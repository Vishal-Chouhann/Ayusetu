import datetime
from typing import Optional
from sqlalchemy.orm import Session
from backend.app.models.audit_log import AuditLog, AuditEventType, AuditSeverity
from backend.app.models.user import User


def log_audit(
    db: Session,
    event_type: str,
    action_details: str,
    severity: str = AuditSeverity.INFO,
    user: Optional[User] = None,
    user_id: Optional[int] = None,
    user_email: Optional[str] = None,
    user_role: Optional[str] = None,
    patient_id: Optional[int] = None,
    hospital_id: Optional[int] = None,
    clinician_id: Optional[int] = None,
    record_id: Optional[int] = None,
    emergency_session_id: Optional[int] = None,
    ip_address: Optional[str] = None,
    success: bool = True
) -> AuditLog:
    if user:
        user_id = user_id or user.id
        user_email = user_email or user.email
        user_role = user_role or user.role

    log_entry = AuditLog(
        event_type=event_type,
        severity=severity,
        user_id=user_id,
        user_email=user_email,
        user_role=user_role,
        patient_id=patient_id,
        hospital_id=hospital_id,
        clinician_id=clinician_id,
        record_id=record_id,
        emergency_session_id=emergency_session_id,
        ip_address=ip_address,
        action_details=action_details,
        success=success,
        created_at=datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)
    return log_entry


def log_access_denied(
    db: Session,
    user: Optional[User],
    reason: str,
    patient_id: Optional[int] = None,
    record_id: Optional[int] = None,
    ip_address: Optional[str] = None
):
    return log_audit(
        db=db,
        event_type=AuditEventType.ACCESS_DENIED,
        severity=AuditSeverity.WARNING,
        user=user,
        patient_id=patient_id,
        record_id=record_id,
        ip_address=ip_address,
        action_details=f"Access Denied: {reason}",
        success=False
    )
