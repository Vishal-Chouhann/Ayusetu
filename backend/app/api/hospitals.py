import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import get_current_active_user, get_password_hash
from backend.app.models.user import User, UserRole, UserStatus
from backend.app.models.hospital import Hospital, Clinician, HospitalVerificationStatus
from backend.app.models.patient import Patient
from backend.app.models.audit_log import AuditEventType
from backend.app.services.audit import log_audit
from backend.app.schemas.auth import ClinicianCreateRequest
from backend.app.schemas.records_and_emergency import HospitalOut, ClinicianOut, PatientOut

router = APIRouter(prefix="/hospitals", tags=["Hospital Administration & Portals"])


@router.get("/my-hospital", response_model=HospitalOut)
def get_my_hospital_details(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.HOSPITAL_ADMIN or not current_user.hospital_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only hospital administrators can access this endpoint")

    return current_user.hospital_profile


@router.get("/public-list", response_model=List[HospitalOut])
def get_verified_hospitals_public_list(db: Session = Depends(get_db)):
    """
    Returns list of verified hospitals so patients can choose a hospital for consultation access grants.
    """
    hospitals = db.query(Hospital).filter(
        Hospital.verification_status == HospitalVerificationStatus.VERIFIED
    ).order_by(Hospital.name.asc()).all()
    return hospitals


@router.get("/clinicians", response_model=List[ClinicianOut])
def list_hospital_clinicians(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.HOSPITAL_ADMIN or not current_user.hospital_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only hospital administrators can view their clinician staff")

    hospital = current_user.hospital_profile
    clinicians = db.query(Clinician).filter(Clinician.hospital_id == hospital.id).all()

    results = []
    for c in clinicians:
        results.append({
            "id": c.id,
            "user_id": c.user_id,
            "full_name": c.user.full_name,
            "email": c.user.email,
            "hospital_id": hospital.id,
            "hospital_name": hospital.name,
            "license_number": c.license_number,
            "specialization": c.specialization,
            "department": c.department,
            "is_active": bool(c.is_active == 1),
            "created_at": c.created_at
        })
    return results


@router.post("/clinicians", response_model=ClinicianOut)
def create_clinician(
    payload: ClinicianCreateRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.HOSPITAL_ADMIN or not current_user.hospital_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only hospital administrators can register clinicians")

    hospital = current_user.hospital_profile
    if hospital.verification_status != HospitalVerificationStatus.VERIFIED:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Hospital must be verified by platform administrator before onboarding clinicians")

    # Check email
    existing_user = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing_user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A user with this email already exists")

    # Create User account for doctor
    user = User(
        email=payload.email.lower(),
        hashed_password=get_password_hash(payload.password),
        full_name=payload.full_name,
        phone_number=payload.phone_number,
        role=UserRole.CLINICIAN,
        status=UserStatus.ACTIVE
    )
    db.add(user)
    db.flush()

    # Create Clinician affiliation
    clinician = Clinician(
        user_id=user.id,
        hospital_id=hospital.id,
        license_number=payload.license_number.strip().upper(),
        specialization=payload.specialization,
        department=payload.department,
        is_active=1
    )
    db.add(clinician)
    db.commit()
    db.refresh(clinician)

    log_audit(
        db=db,
        event_type="CLINICIAN_REGISTERED",
        action_details=f"Hospital Admin {current_user.email} onboarded Clinician Dr. {user.full_name} (License: {clinician.license_number}) to {hospital.name}",
        user=current_user,
        hospital_id=hospital.id,
        clinician_id=clinician.id
    )

    return {
        "id": clinician.id,
        "user_id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "hospital_id": hospital.id,
        "hospital_name": hospital.name,
        "license_number": clinician.license_number,
        "specialization": clinician.specialization,
        "department": clinician.department,
        "is_active": True,
        "created_at": clinician.created_at
    }


@router.patch("/clinicians/{clinician_id}/toggle-status")
def toggle_clinician_status(
    clinician_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.HOSPITAL_ADMIN or not current_user.hospital_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only hospital administrators can manage clinician status")

    hospital = current_user.hospital_profile
    clinician = db.query(Clinician).filter(
        Clinician.id == clinician_id,
        Clinician.hospital_id == hospital.id
    ).first()

    if not clinician:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clinician not found in your hospital")

    clinician.is_active = 0 if clinician.is_active == 1 else 1
    db.commit()

    log_audit(
        db=db,
        event_type="CLINICIAN_STATUS_CHANGED",
        action_details=f"Clinician Dr. {clinician.user.full_name} status updated to {'ACTIVE' if clinician.is_active == 1 else 'DEACTIVATED'}",
        user=current_user,
        hospital_id=hospital.id,
        clinician_id=clinician.id
    )

    return {"message": f"Clinician status set to {'ACTIVE' if clinician.is_active == 1 else 'INACTIVE'}.", "is_active": bool(clinician.is_active == 1)}


@router.get("/patient-search/{patient_health_id}")
def search_patient_by_health_id(
    patient_health_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Search for patient by verified internal Patient Health ID.
    Does NOT reveal records without valid consent or emergency session.
    """
    if current_user.role not in [UserRole.CLINICIAN, UserRole.HOSPITAL_ADMIN]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only authorized hospital personnel can search patients")

    patient = db.query(Patient).filter(Patient.patient_health_id == patient_health_id.strip()).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No patient found with specified Patient Health ID")

    # Return non-sensitive demographic info for identity verification
    return {
        "id": patient.id,
        "patient_health_id": patient.patient_health_id,
        "full_name": patient.user.full_name,
        "gender": patient.gender,
        "date_of_birth": patient.date_of_birth.isoformat(),
        "blood_group": patient.blood_group,
        "emergency_contact_name": patient.emergency_contact_name,
        "emergency_contact_phone": patient.emergency_contact_phone,
        "emergency_contact_relation": patient.emergency_contact_relation,
        "emergency_sharing_policy": patient.emergency_sharing_policy
    }
