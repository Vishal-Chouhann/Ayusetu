import uuid
import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.core.security import get_current_active_user, verify_password
from backend.app.models.user import User, UserRole
from backend.app.models.hospital import Clinician, HospitalVerificationStatus
from backend.app.models.patient import Patient
from backend.app.models.access_and_emergency import (
    EmergencySession, EmergencySessionStatus, EmergencyReviewStatus
)
from backend.app.models.audit_log import AuditEventType, AuditSeverity
from backend.app.services.audit import log_audit
from backend.app.schemas.records_and_emergency import (
    EmergencyAccessInitiateRequest, EmergencyAccessExtendRequest,
    EmergencySessionOut, EmergencyReviewRequest
)

router = APIRouter(prefix="/emergency", tags=["Emergency Break-Glass Access"])


@router.post("/initiate", response_model=EmergencySessionOut)
def initiate_emergency_access(
    payload: EmergencyAccessInitiateRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.CLINICIAN or not current_user.clinician_profile:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Emergency break-glass access is restricted to verified, active clinicians."
        )

    clinician = current_user.clinician_profile
    if clinician.is_active != 1:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Clinician account is inactive")

    hospital = clinician.hospital
    if not hospital or hospital.verification_status != HospitalVerificationStatus.VERIFIED:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Affiliated hospital is not verified")

    patient = db.query(Patient).filter(Patient.patient_health_id == payload.patient_health_id.strip()).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found with the specified Patient Health ID. Emergency access requires verified patient identity."
        )

    # Check for repeated emergency overrides (Security rule: flag suspicious velocity)
    now = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    twenty_four_hours_ago = now - datetime.timedelta(hours=24)
    recent_sessions_count = db.query(EmergencySession).filter(
        EmergencySession.clinician_id == clinician.id,
        EmergencySession.started_at >= twenty_four_hours_ago
    ).count()

    is_suspicious = recent_sessions_count >= 3

    # Create 30-minute time-limited emergency session
    duration_min = settings.EMERGENCY_SESSION_DURATION_MINUTES
    expires_at = now + datetime.timedelta(minutes=duration_min)
    review_deadline = now + datetime.timedelta(hours=24)
    session_token = f"emg_{uuid.uuid4().hex}"

    session = EmergencySession(
        session_token=session_token,
        clinician_id=clinician.id,
        hospital_id=hospital.id,
        patient_id=patient.id,
        reason=payload.reason.strip(),
        status=EmergencySessionStatus.ACTIVE,
        started_at=now,
        expires_at=expires_at,
        review_target_deadline=review_deadline,
        extension_count=0,
        records_accessed_count=0,
        review_status=EmergencyReviewStatus.FLAGGED_SUSPICIOUS if is_suspicious else EmergencyReviewStatus.PENDING_REVIEW,
        patient_notified=True,
        notification_timestamp=now
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    # Audit log
    log_audit(
        db=db,
        event_type=AuditEventType.EMERGENCY_ACCESS_INITIATED,
        severity=AuditSeverity.CRITICAL,
        action_details=f"BREAK-GLASS EMERGENCY ACCESS INITIATED by Dr. {current_user.full_name} ({hospital.name}) for Patient {patient.patient_health_id}. Clinical Reason: {payload.reason}",
        user=current_user,
        patient_id=patient.id,
        hospital_id=hospital.id,
        clinician_id=clinician.id,
        emergency_session_id=session.id
    )

    if is_suspicious:
        log_audit(
            db=db,
            event_type=AuditEventType.SUSPICIOUS_OVERRIDE_ALERT,
            severity=AuditSeverity.CRITICAL,
            action_details=f"ALERT: Clinician Dr. {current_user.full_name} has initiated {recent_sessions_count + 1} emergency overrides in the last 24 hours. Flagged for urgent administrative review.",
            user=current_user,
            patient_id=patient.id,
            hospital_id=hospital.id,
            clinician_id=clinician.id,
            emergency_session_id=session.id
        )

    return {
        "id": session.id,
        "session_token": session.session_token,
        "clinician_id": clinician.id,
        "clinician_name": current_user.full_name,
        "hospital_id": hospital.id,
        "hospital_name": hospital.name,
        "patient_id": patient.id,
        "patient_health_id": patient.patient_health_id,
        "patient_name": patient.user.full_name,
        "reason": session.reason,
        "status": session.status,
        "started_at": session.started_at,
        "expires_at": session.expires_at,
        "review_target_deadline": session.review_target_deadline,
        "extension_count": session.extension_count,
        "records_accessed_count": session.records_accessed_count,
        "review_status": session.review_status,
        "review_notes": session.review_notes,
        "patient_notified": session.patient_notified
    }


@router.post("/extend/{session_token}", response_model=EmergencySessionOut)
def extend_emergency_access(
    session_token: str,
    payload: EmergencyAccessExtendRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.CLINICIAN or not current_user.clinician_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only clinicians can extend emergency sessions")

    # Mandatory reauthentication check
    if not verify_password(payload.reauth_password, current_user.hashed_password):
        log_audit(
            db=db,
            event_type=AuditEventType.ACCESS_DENIED,
            severity=AuditSeverity.WARNING,
            action_details=f"Reauthentication failed during emergency session extension attempt for session {session_token}",
            user=current_user,
            success=False
        )
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Reauthentication failed: Invalid password")

    clinician = current_user.clinician_profile
    session = db.query(EmergencySession).filter(
        EmergencySession.session_token == session_token,
        EmergencySession.clinician_id == clinician.id
    ).first()

    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Emergency session not found")

    if session.status == EmergencySessionStatus.CLOSED:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot extend a closed emergency session")

    # Extend session by 30 minutes
    session.expires_at = session.expires_at + datetime.timedelta(minutes=30)
    session.extension_count += 1
    now_utc = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    session.extension_reason = (session.extension_reason or "") + f" | [{now_utc.isoformat()}] {payload.extension_reason}"
    session.status = EmergencySessionStatus.EXTENDED
    db.commit()
    db.refresh(session)

    log_audit(
        db=db,
        event_type=AuditEventType.EMERGENCY_ACCESS_EXTENDED,
        severity=AuditSeverity.CRITICAL,
        action_details=f"Emergency session #{session.id} extended by 30 mins by Dr. {current_user.full_name}. Reason: {payload.extension_reason}",
        user=current_user,
        patient_id=session.patient_id,
        hospital_id=session.hospital_id,
        clinician_id=session.clinician_id,
        emergency_session_id=session.id
    )

    return {
        "id": session.id,
        "session_token": session.session_token,
        "clinician_id": clinician.id,
        "clinician_name": current_user.full_name,
        "hospital_id": clinician.hospital_id,
        "hospital_name": clinician.hospital.name,
        "patient_id": session.patient_id,
        "patient_health_id": session.patient.patient_health_id,
        "patient_name": session.patient.user.full_name,
        "reason": session.reason,
        "status": session.status,
        "started_at": session.started_at,
        "expires_at": session.expires_at,
        "review_target_deadline": session.review_target_deadline,
        "extension_count": session.extension_count,
        "records_accessed_count": session.records_accessed_count,
        "review_status": session.review_status,
        "review_notes": session.review_notes,
        "patient_notified": session.patient_notified
    }


@router.post("/close/{session_token}")
def close_emergency_access(
    session_token: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    session = db.query(EmergencySession).filter(EmergencySession.session_token == session_token).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Emergency session not found")

    session.status = EmergencySessionStatus.CLOSED
    db.commit()

    log_audit(
        db=db,
        event_type=AuditEventType.EMERGENCY_ACCESS_TERMINATED,
        action_details=f"Emergency session #{session.id} formally closed by {current_user.email}",
        user=current_user,
        patient_id=session.patient_id,
        emergency_session_id=session.id
    )

    return {"message": "Emergency session closed successfully."}


# -------------------------------------------------------------
# AUDIT & RETROSPECTIVE REVIEW DASHBOARD (Requirement 5.9)
# -------------------------------------------------------------
@router.get("/review-list", response_model=List[EmergencySessionOut])
def get_emergency_sessions_for_review(
    review_status: Optional[str] = None,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    # Administrators and hospital compliance leads can view emergency events
    if current_user.role not in [UserRole.SYSTEM_ADMIN, UserRole.HOSPITAL_ADMIN]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only platform administrators and hospital compliance admins can review emergency access events")

    query = db.query(EmergencySession)
    if current_user.role == UserRole.HOSPITAL_ADMIN and current_user.hospital_profile:
        query = query.filter(EmergencySession.hospital_id == current_user.hospital_profile.id)

    if review_status:
        query = query.filter(EmergencySession.review_status == review_status)

    sessions = query.order_by(EmergencySession.started_at.desc()).all()
    results = []
    for s in sessions:
        results.append({
            "id": s.id,
            "session_token": s.session_token,
            "clinician_id": s.clinician_id,
            "clinician_name": s.clinician.user.full_name if s.clinician and s.clinician.user else "Unknown",
            "hospital_id": s.hospital_id,
            "hospital_name": s.hospital.name if s.hospital else "Unknown",
            "patient_id": s.patient_id,
            "patient_health_id": s.patient.patient_health_id if s.patient else "Unknown",
            "patient_name": s.patient.user.full_name if s.patient and s.patient.user else "Unknown",
            "reason": s.reason,
            "status": s.status,
            "started_at": s.started_at,
            "expires_at": s.expires_at,
            "review_target_deadline": s.review_target_deadline,
            "extension_count": s.extension_count,
            "records_accessed_count": s.records_accessed_count,
            "review_status": s.review_status,
            "review_notes": s.review_notes,
            "patient_notified": s.patient_notified
        })
    return results


@router.post("/review/{session_id}")
def submit_retrospective_review(
    session_id: int,
    payload: EmergencyReviewRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.SYSTEM_ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only system administrators can audit and sign off on emergency sessions")

    session = db.query(EmergencySession).filter(EmergencySession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Emergency session not found")

    session.review_status = payload.review_status
    session.review_notes = payload.review_notes
    session.reviewed_by_admin_id = current_user.id
    session.reviewed_at = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    db.commit()

    log_audit(
        db=db,
        event_type="EMERGENCY_AUDIT_COMPLETED",
        severity=AuditSeverity.AUDIT,
        action_details=f"Emergency session #{session.id} reviewed by Admin {current_user.email}. Outcome: {payload.review_status}. Notes: {payload.review_notes}",
        user=current_user,
        patient_id=session.patient_id,
        emergency_session_id=session.id
    )

    return {"message": "Retrospective review recorded successfully.", "review_status": session.review_status}
