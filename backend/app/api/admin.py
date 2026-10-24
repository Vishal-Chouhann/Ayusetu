import datetime
from typing import List, Optional
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import get_current_active_user, require_roles
from backend.app.models.user import User, UserRole, UserStatus
from backend.app.models.hospital import Hospital, Clinician, HospitalVerificationStatus
from backend.app.models.patient import Patient
from backend.app.models.medical_record import MedicalRecord
from backend.app.models.access_and_emergency import EmergencySession
from backend.app.models.audit_log import AuditLog, AuditEventType, AuditSeverity
from backend.app.services.audit import log_audit
from backend.app.schemas.records_and_emergency import HospitalOut, AuditLogOut

router = APIRouter(prefix="/admin", tags=["Platform Administration"])


class HospitalVerifyAction(BaseModel):
    hospital_id: int
    action: str = Field(..., pattern="^(APPROVE|REJECT)$")
    rejection_reason: Optional[str] = None


@router.get("/hospitals", response_model=List[HospitalOut])
def get_hospitals_admin_list(
    status_filter: Optional[str] = None,
    current_user: User = Depends(require_roles([UserRole.SYSTEM_ADMIN])),
    db: Session = Depends(get_db)
):
    query = db.query(Hospital)
    if status_filter:
        query = query.filter(Hospital.verification_status == status_filter.upper())
    return query.order_by(Hospital.created_at.desc()).all()


@router.post("/hospitals/verify")
def verify_hospital_registration(
    payload: HospitalVerifyAction,
    current_user: User = Depends(require_roles([UserRole.SYSTEM_ADMIN])),
    db: Session = Depends(get_db)
):
    hospital = db.query(Hospital).filter(Hospital.id == payload.hospital_id).first()
    if not hospital:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hospital facility not found")

    admin_user = hospital.admin_user

    if payload.action == "APPROVE":
        hospital.verification_status = HospitalVerificationStatus.VERIFIED
        hospital.verified_at = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
        hospital.verified_by_user_id = current_user.id
        hospital.rejection_reason = None

        # Activate the hospital admin user account
        if admin_user:
            admin_user.status = UserStatus.ACTIVE

        log_audit(
            db=db,
            event_type=AuditEventType.HOSPITAL_VERIFIED,
            severity=AuditSeverity.AUDIT,
            action_details=f"Hospital '{hospital.name}' (NIN: {hospital.nin}) approved and verified by Platform Admin {current_user.email}",
            user=current_user,
            hospital_id=hospital.id
        )
        message = f"Hospital '{hospital.name}' has been verified and facility admin account activated."

    else:
        hospital.verification_status = HospitalVerificationStatus.REJECTED
        hospital.rejection_reason = payload.rejection_reason or "Registration criteria not met."
        if admin_user:
            admin_user.status = UserStatus.SUSPENDED

        log_audit(
            db=db,
            event_type="HOSPITAL_REJECTED",
            severity=AuditSeverity.WARNING,
            action_details=f"Hospital '{hospital.name}' (NIN: {hospital.nin}) rejected by Admin {current_user.email}. Reason: {hospital.rejection_reason}",
            user=current_user,
            hospital_id=hospital.id
        )
        message = f"Hospital '{hospital.name}' registration was rejected."

    db.commit()
    db.refresh(hospital)

    return {
        "message": message,
        "hospital_id": hospital.id,
        "verification_status": hospital.verification_status
    }


@router.get("/audit-logs", response_model=List[AuditLogOut])
def get_platform_audit_logs(
    limit: int = 100,
    severity: Optional[str] = None,
    event_type: Optional[str] = None,
    current_user: User = Depends(require_roles([UserRole.SYSTEM_ADMIN])),
    db: Session = Depends(get_db)
):
    query = db.query(AuditLog)
    if severity:
        query = query.filter(AuditLog.severity == severity.upper())
    if event_type:
        query = query.filter(AuditLog.event_type == event_type)

    logs = query.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return logs


@router.get("/system-stats")
def get_system_stats(
    current_user: User = Depends(require_roles([UserRole.SYSTEM_ADMIN])),
    db: Session = Depends(get_db)
):
    total_patients = db.query(Patient).count()
    total_hospitals = db.query(Hospital).count()
    verified_hospitals = db.query(Hospital).filter(Hospital.verification_status == HospitalVerificationStatus.VERIFIED).count()
    pending_hospitals = db.query(Hospital).filter(Hospital.verification_status == HospitalVerificationStatus.PENDING).count()
    total_clinicians = db.query(Clinician).count()
    total_records = db.query(MedicalRecord).count()
    emergency_sessions_count = db.query(EmergencySession).count()
    flagged_emergencies = db.query(EmergencySession).filter(EmergencySession.review_status == "FLAGGED_SUSPICIOUS").count()

    return {
        "patients": total_patients,
        "total_hospitals": total_hospitals,
        "verified_hospitals": verified_hospitals,
        "pending_hospitals": pending_hospitals,
        "active_clinicians": total_clinicians,
        "medical_records": total_records,
        "emergency_sessions_total": emergency_sessions_count,
        "flagged_suspicious_overrides": flagged_emergencies
    }
