import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base, utc_now


class AuditEventType:
    RECORD_VIEW = "RECORD_VIEW"
    RECORD_UPLOAD = "RECORD_UPLOAD"
    RECORD_DOWNLOAD = "RECORD_DOWNLOAD"
    EMERGENCY_ACCESS_INITIATED = "EMERGENCY_ACCESS_INITIATED"
    EMERGENCY_ACCESS_EXTENDED = "EMERGENCY_ACCESS_EXTENDED"
    EMERGENCY_ACCESS_TERMINATED = "EMERGENCY_ACCESS_TERMINATED"
    PERMISSION_GRANTED = "PERMISSION_GRANTED"
    PERMISSION_REVOKED = "PERMISSION_REVOKED"
    ACCESS_DENIED = "ACCESS_DENIED"
    LOGIN_SUCCESS = "LOGIN_SUCCESS"
    LOGIN_FAILURE = "LOGIN_FAILURE"
    AMENDMENT_CREATED = "AMENDMENT_CREATED"
    HOSPITAL_VERIFIED = "HOSPITAL_VERIFIED"
    SUSPICIOUS_OVERRIDE_ALERT = "SUSPICIOUS_OVERRIDE_ALERT"


class AuditSeverity:
    INFO = "INFO"
    WARNING = "WARNING"
    CRITICAL = "CRITICAL"
    AUDIT = "AUDIT"


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    event_type = Column(String(64), nullable=False, index=True)
    severity = Column(String(20), default=AuditSeverity.INFO, nullable=False, index=True)
    
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    user_email = Column(String(255), nullable=True)
    user_role = Column(String(50), nullable=True)
    
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=True, index=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=True, index=True)
    clinician_id = Column(Integer, ForeignKey("clinicians.id"), nullable=True)
    record_id = Column(Integer, ForeignKey("medical_records.id"), nullable=True)
    emergency_session_id = Column(Integer, ForeignKey("emergency_sessions.id"), nullable=True)
    
    ip_address = Column(String(50), nullable=True)
    action_details = Column(Text, nullable=False)
    success = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False, index=True)

    # Relationships
    user = relationship("User", back_populates="audit_logs")
