import os
import hashlib
import hmac
import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status, Response
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import get_current_active_user
from backend.app.models.user import User, UserRole
from backend.app.models.hospital import Hospital, Clinician, HospitalVerificationStatus
from backend.app.models.patient import Patient
from backend.app.models.medical_record import (
    MedicalRecord, RecordSourceType, RecordType, MedicalFact, FactProvenance
)
from backend.app.models.access_and_emergency import (
    AccessGrant, GrantStatus, EmergencySession, EmergencySessionStatus
)
from backend.app.models.audit_log import AuditEventType, AuditSeverity
from backend.app.services.audit import log_audit, log_access_denied
from backend.app.services.storage import storage_service
from backend.app.services.ocr_ai import ocr_ai_service
from backend.app.schemas.records_and_emergency import (
    MedicalRecordOut, AmendmentCreateRequest
)

router = APIRouter(prefix="/records", tags=["Medical Records"])


def check_clinician_access_to_patient(
    db: Session,
    clinician: Clinician,
    patient: Patient,
    emergency_token: Optional[str] = None
) -> dict:
    """
    Enforces authorization logic for clinicians accessing a patient's records.
    Returns authorization metadata: { "is_emergency": bool, "allowed_sources": ["HOSPITAL", ...], "granted_record_ids": [] }
    """
    # 1. Check if an active emergency session exists for this clinician and patient
    if emergency_token:
        emerg_session = db.query(EmergencySession).filter(
            EmergencySession.session_token == emergency_token,
            EmergencySession.clinician_id == clinician.id,
            EmergencySession.patient_id == patient.id,
            EmergencySession.status.in_([EmergencySessionStatus.ACTIVE, EmergencySessionStatus.EXTENDED])
        ).first()

        now_utc = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
        if emerg_session:
            # Check expiry
            if emerg_session.expires_at < now_utc:
                emerg_session.status = EmergencySessionStatus.EXPIRED
                db.commit()
                log_audit(
                    db=db,
                    event_type=AuditEventType.ACCESS_DENIED,
                    severity=AuditSeverity.WARNING,
                    user_id=clinician.user_id,
                    patient_id=patient.id,
                    emergency_session_id=emerg_session.id,
                    action_details=f"Emergency session expired for patient {patient.patient_health_id}"
                )
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Emergency access session has expired. Reauthentication and extension required."
                )

            # Option B: Emergency access grants access to full available hospital-uploaded history
            allowed_sources = [RecordSourceType.HOSPITAL]
            # If patient's policy specifically enables patient-uploaded records in emergencies:
            if patient.emergency_sharing_policy == "ALL_RECORDS_ON_EMERGENCY":
                allowed_sources.append(RecordSourceType.PATIENT)

            return {
                "is_emergency": True,
                "emergency_session_id": emerg_session.id,
                "allowed_sources": allowed_sources,
                "granted_record_ids": None
            }

    # 2. Check for active AccessGrant for this clinician or hospital
    now = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    grants = db.query(AccessGrant).filter(
        AccessGrant.patient_id == patient.id,
        AccessGrant.status == GrantStatus.ACTIVE,
        AccessGrant.expires_at > now,
        (
            (AccessGrant.clinician_id == clinician.id) |
            (AccessGrant.hospital_id == clinician.hospital_id)
        )
    ).all()

    if grants:
        # Patient has granted normal consultation access
        # Check if grant is for specific records or full hospital consultation
        allowed_sources = [RecordSourceType.HOSPITAL]
        explicit_record_ids = []
        for g in grants:
            if g.record_id:
                explicit_record_ids.append(g.record_id)

        return {
            "is_emergency": False,
            "emergency_session_id": None,
            "allowed_sources": allowed_sources,
            "granted_record_ids": explicit_record_ids if explicit_record_ids else None
        }

    # If no active emergency session and no active access grant:
    log_access_denied(
        db=db,
        user=clinician.user,
        patient_id=patient.id,
        reason=f"Clinician {clinician.license_number} attempted to view records for Patient {patient.patient_health_id} without active consent or emergency break-glass session."
    )
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Access Denied: Patient has not authorized this hospital/clinician for normal consultation. In a medical emergency, use 'Emergency Break-Glass Access'."
    )


def serialize_record(record: MedicalRecord) -> dict:
    return {
        "id": record.id,
        "patient_id": record.patient_id,
        "patient_health_id": record.patient.patient_health_id if record.patient else None,
        "source_type": record.source_type,
        "hospital_id": record.hospital_id,
        "hospital_name": record.hospital.name if record.hospital else ("Patient Upload" if record.source_type == RecordSourceType.PATIENT else None),
        "clinician_id": record.clinician_id,
        "clinician_name": record.clinician.user.full_name if (record.clinician and record.clinician.user) else None,
        "record_type": record.record_type,
        "title": record.title,
        "description": record.description,
        "record_date": record.record_date,
        "file_name": record.file_name,
        "file_size": record.file_size,
        "mime_type": record.mime_type,
        "file_hash": record.file_hash,
        "is_amendment": record.is_amendment,
        "amends_record_id": record.amends_record_id,
        "amendment_reason": record.amendment_reason,
        "created_at": record.created_at
    }


# -------------------------------------------------------------
# 1. PATIENT: View own records (Separated into Hospital vs Patient)
# -------------------------------------------------------------
@router.get("/patient/my-records")
def get_patient_my_records(
    source_type: Optional[str] = None,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.PATIENT or not current_user.patient_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only patients can access this endpoint")

    patient = current_user.patient_profile
    query = db.query(MedicalRecord).filter(MedicalRecord.patient_id == patient.id)
    if source_type:
        query = query.filter(MedicalRecord.source_type == source_type)

    records = query.order_by(MedicalRecord.record_date.desc(), MedicalRecord.created_at.desc()).all()
    
    hospital_records = [serialize_record(r) for r in records if r.source_type == RecordSourceType.HOSPITAL]
    patient_records = [serialize_record(r) for r in records if r.source_type == RecordSourceType.PATIENT]

    log_audit(
        db=db,
        event_type=AuditEventType.RECORD_VIEW,
        action_details=f"Patient viewed own medical records portfolio ({len(records)} records)",
        user=current_user,
        patient_id=patient.id
    )

    return {
        "patient_health_id": patient.patient_health_id,
        "hospital_records": hospital_records,
        "patient_records": patient_records,
        "total_count": len(records)
    }


# -------------------------------------------------------------
# 2. PATIENT: Upload personal medical document
# -------------------------------------------------------------
@router.post("/patient/upload")
async def patient_upload_record(
    title: str = Form(...),
    record_type: str = Form("PERSONAL_DOCUMENT"),
    description: Optional[str] = Form(None),
    record_date: Optional[str] = Form(None),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.PATIENT or not current_user.patient_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only patients can upload personal records here")

    patient = current_user.patient_profile

    # Read and store file
    file_bytes = await file.read()
    if len(file_bytes) > 15 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File size exceeds maximum 15MB limit")

    relative_path, sha256_hash, file_size = storage_service.save_file(
        content=file_bytes,
        original_filename=file.filename or "personal_record.pdf",
        patient_id=patient.id,
        content_type=file.content_type or "application/octet-stream",
    )

    rec_date = datetime.date.today()
    if record_date:
        try:
            rec_date = datetime.datetime.strptime(record_date, "%Y-%m-%d").date()
        except ValueError:
            pass

    # Strictly assign source_type = PATIENT
    record = MedicalRecord(
        patient_id=patient.id,
        source_type=RecordSourceType.PATIENT,
        hospital_id=None,
        clinician_id=None,
        record_type=record_type,
        title=title,
        description=description,
        record_date=rec_date,
        file_path=relative_path,
        file_name=file.filename or "document",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
        file_hash=sha256_hash,
        is_amendment=False
    )
    db.add(record)
    db.flush()

    # Extract facts via OCR/AI
    text_content = ocr_ai_service.extract_text_from_file(file_bytes, file.content_type or "", file.filename or "")
    extracted_facts = ocr_ai_service.analyze_document(text_content, record_id=record.id)
    for ef in extracted_facts:
        fact = MedicalFact(
            patient_id=patient.id,
            record_id=record.id,
            category=ef["category"],
            name=ef["name"],
            detail=ef["detail"],
            value=ef.get("value"),
            unit=ef.get("unit"),
            status=ef.get("status", "ACTIVE"),
            provenance=FactProvenance.PATIENT_ENTERED
        )
        db.add(fact)

    db.commit()
    db.refresh(record)

    log_audit(
        db=db,
        event_type=AuditEventType.RECORD_UPLOAD,
        action_details=f"Patient uploaded personal record: '{record.title}' (ID: {record.id})",
        user=current_user,
        patient_id=patient.id,
        record_id=record.id
    )

    return {
        "message": "Personal medical record uploaded successfully.",
        "record": serialize_record(record),
        "extracted_facts_count": len(extracted_facts)
    }


# -------------------------------------------------------------
# 3. CLINICIAN: Upload hospital medical record
# -------------------------------------------------------------
@router.post("/clinician/upload")
async def clinician_upload_record(
    patient_health_id: str = Form(...),
    title: str = Form(...),
    record_type: str = Form(...),
    description: Optional[str] = Form(None),
    record_date: Optional[str] = Form(None),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.CLINICIAN or not current_user.clinician_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only authorized clinicians can upload hospital records")

    clinician = current_user.clinician_profile
    if clinician.is_active != 1:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Clinician account is inactive")

    hospital = clinician.hospital
    if not hospital or hospital.verification_status != HospitalVerificationStatus.VERIFIED:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Affiliated hospital is not verified")

    patient = db.query(Patient).filter(Patient.patient_health_id == patient_health_id.strip()).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient with specified Health ID not found")

    file_bytes = await file.read()
    if len(file_bytes) > 15 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File size exceeds maximum 15MB limit")

    relative_path, sha256_hash, file_size = storage_service.save_file(
        content=file_bytes,
        original_filename=file.filename or "hospital_record.pdf",
        patient_id=patient.id,
        content_type=file.content_type or "application/octet-stream",
    )

    rec_date = datetime.date.today()
    if record_date:
        try:
            rec_date = datetime.datetime.strptime(record_date, "%Y-%m-%d").date()
        except ValueError:
            pass

    # Strictly assign source_type = HOSPITAL, linking hospital_id and clinician_id
    record = MedicalRecord(
        patient_id=patient.id,
        source_type=RecordSourceType.HOSPITAL,
        hospital_id=hospital.id,
        clinician_id=clinician.id,
        record_type=record_type,
        title=title,
        description=description,
        record_date=rec_date,
        file_path=relative_path,
        file_name=file.filename or "hospital_document",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
        file_hash=sha256_hash,
        is_amendment=False
    )
    db.add(record)
    db.flush()

    # AI Extraction
    text_content = ocr_ai_service.extract_text_from_file(file_bytes, file.content_type or "", file.filename or "")
    extracted_facts = ocr_ai_service.analyze_document(text_content, record_id=record.id)
    for ef in extracted_facts:
        fact = MedicalFact(
            patient_id=patient.id,
            record_id=record.id,
            category=ef["category"],
            name=ef["name"],
            detail=ef["detail"],
            value=ef.get("value"),
            unit=ef.get("unit"),
            status=ef.get("status", "ACTIVE"),
            provenance=FactProvenance.UNVERIFIED_AI_EXTRACTED
        )
        db.add(fact)

    db.commit()
    db.refresh(record)

    log_audit(
        db=db,
        event_type=AuditEventType.RECORD_UPLOAD,
        action_details=f"Clinician Dr. {clinician.user.full_name} ({hospital.name}) uploaded hospital record '{record.title}' for Patient {patient.patient_health_id}",
        user=current_user,
        patient_id=patient.id,
        hospital_id=hospital.id,
        clinician_id=clinician.id,
        record_id=record.id
    )

    return {
        "message": "Hospital medical record uploaded successfully.",
        "record": serialize_record(record),
        "extracted_facts_count": len(extracted_facts)
    }


# -------------------------------------------------------------
# 4. CLINICIAN / HOSPITAL: View patient records (Enforces authorization)
# -------------------------------------------------------------
@router.get("/hospital/patient-records/{patient_health_id}")
def clinician_view_patient_records(
    patient_health_id: str,
    emergency_token: Optional[str] = None,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.CLINICIAN or not current_user.clinician_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only authorized clinicians can access patient clinical records")

    clinician = current_user.clinician_profile
    patient = db.query(Patient).filter(Patient.patient_health_id == patient_health_id.strip()).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient with specified Health ID not found")

    # Enforce access checks
    auth_ctx = check_clinician_access_to_patient(db, clinician, patient, emergency_token)
    allowed_sources = auth_ctx["allowed_sources"]
    granted_record_ids = auth_ctx["granted_record_ids"]

    query = db.query(MedicalRecord).filter(
        MedicalRecord.patient_id == patient.id,
        MedicalRecord.source_type.in_(allowed_sources)
    )

    # If granted specific record ids, allow those in addition
    if granted_record_ids:
        query = query.filter(
            (MedicalRecord.source_type == RecordSourceType.HOSPITAL) |
            (MedicalRecord.id.in_(granted_record_ids))
        )

    records = query.order_by(MedicalRecord.record_date.desc(), MedicalRecord.created_at.desc()).all()

    # Update emergency session count if applicable
    if auth_ctx["is_emergency"] and auth_ctx["emergency_session_id"]:
        session_obj = db.query(EmergencySession).filter(EmergencySession.id == auth_ctx["emergency_session_id"]).first()
        if session_obj:
            session_obj.records_accessed_count = len(records)
            db.commit()

    log_audit(
        db=db,
        event_type=AuditEventType.RECORD_VIEW,
        action_details=f"Clinician Dr. {clinician.user.full_name} ({clinician.hospital.name}) viewed {len(records)} records for Patient {patient.patient_health_id}. Emergency: {auth_ctx['is_emergency']}",
        user=current_user,
        patient_id=patient.id,
        hospital_id=clinician.hospital_id,
        clinician_id=clinician.id,
        emergency_session_id=auth_ctx["emergency_session_id"]
    )

    return {
        "patient": {
            "patient_health_id": patient.patient_health_id,
            "full_name": patient.user.full_name,
            "date_of_birth": patient.date_of_birth.isoformat(),
            "gender": patient.gender,
            "blood_group": patient.blood_group,
            "emergency_contact": f"{patient.emergency_contact_name or ''} ({patient.emergency_contact_phone or ''})".strip()
        },
        "is_emergency_session": auth_ctx["is_emergency"],
        "records": [serialize_record(r) for r in records]
    }


# -------------------------------------------------------------
# 5. ATTRITUBLE AMENDMENTS (Requirement: Hospitals cannot mutate/delete existing records)
# -------------------------------------------------------------
@router.post("/amend")
def amend_record(
    payload: AmendmentCreateRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.CLINICIAN or not current_user.clinician_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only clinicians can record attributable amendments")

    clinician = current_user.clinician_profile
    original = db.query(MedicalRecord).filter(MedicalRecord.id == payload.original_record_id).first()
    if not original:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target medical record not found")

    if original.source_type != RecordSourceType.HOSPITAL:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only hospital-uploaded records can be formally amended")

    # Create new amendment record without altering the original record's immutable file or content
    amendment = MedicalRecord(
        patient_id=original.patient_id,
        source_type=RecordSourceType.HOSPITAL,
        hospital_id=clinician.hospital_id,
        clinician_id=clinician.id,
        record_type=original.record_type,
        title=f"AMENDMENT: {payload.title}",
        description=payload.description or f"Amendment to record #{original.id}",
        record_date=payload.record_date or datetime.date.today(),
        file_path=original.file_path,  # References supporting document
        file_name=original.file_name,
        file_size=original.file_size,
        mime_type=original.mime_type,
        file_hash=original.file_hash,
        is_amendment=True,
        amends_record_id=original.id,
        amendment_reason=payload.amendment_reason
    )
    db.add(amendment)
    db.commit()
    db.refresh(amendment)

    log_audit(
        db=db,
        event_type=AuditEventType.AMENDMENT_CREATED,
        severity=AuditSeverity.AUDIT,
        action_details=f"Attributable amendment created by Dr. {clinician.user.full_name} for record #{original.id}. Reason: {payload.amendment_reason}",
        user=current_user,
        patient_id=original.patient_id,
        hospital_id=clinician.hospital_id,
        clinician_id=clinician.id,
        record_id=amendment.id
    )

    return {
        "message": "Attributable amendment recorded. Original record preserved unchanged.",
        "amendment": serialize_record(amendment)
    }


# -------------------------------------------------------------
# 6. DOWNLOAD / VIEW SECURE FILE (Enforces permission checks)
# -------------------------------------------------------------
@router.get("/download/{record_id}")
def download_record_document(
    record_id: int,
    emergency_token: Optional[str] = None,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    record = db.query(MedicalRecord).filter(MedicalRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medical record not found")

    patient = record.patient

    # Check permission
    is_authorized = False
    is_emergency = False

    # A. Patient viewing own record
    if current_user.role == UserRole.PATIENT and current_user.patient_profile:
        if current_user.patient_profile.id == record.patient_id:
            is_authorized = True

    # B. Clinician viewing record
    elif current_user.role == UserRole.CLINICIAN and current_user.clinician_profile:
        clinician = current_user.clinician_profile
        auth_ctx = check_clinician_access_to_patient(db, clinician, patient, emergency_token)
        is_emergency = auth_ctx["is_emergency"]
        if record.source_type in auth_ctx["allowed_sources"]:
            is_authorized = True
        elif auth_ctx["granted_record_ids"] and record.id in auth_ctx["granted_record_ids"]:
            is_authorized = True

    # Administrators CANNOT download medical files (Restricted per Section 2.C)
    elif current_user.role == UserRole.SYSTEM_ADMIN:
        log_access_denied(
            db=db,
            user=current_user,
            patient_id=record.patient_id,
            record_id=record.id,
            reason="Platform administrators are restricted from accessing medical documents per privacy policy."
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Restricted: Platform administrators do not have authorization to view or download patient medical documents."
        )

    if not is_authorized:
        log_access_denied(
            db=db,
            user=current_user,
            patient_id=record.patient_id,
            record_id=record.id,
            reason="Unauthorized attempt to download medical document."
        )
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access Denied: You are not authorized to view this document.")

    try:
        content = storage_service.read_file(record.file_path)
    except FileNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File content not found in secure storage")

    if not hmac.compare_digest(hashlib.sha256(content).hexdigest(), record.file_hash):
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Stored document failed its integrity check")

    log_audit(
        db=db,
        event_type=AuditEventType.RECORD_DOWNLOAD,
        action_details=f"Document '{record.file_name}' (Record #{record.id}) downloaded by {current_user.email}. Emergency: {is_emergency}",
        user=current_user,
        patient_id=record.patient_id,
        record_id=record.id
    )

    return Response(
        content=content,
        media_type=record.mime_type,
        headers={"Content-Disposition": f"inline; filename={record.file_name}"}
    )
