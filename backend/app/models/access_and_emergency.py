import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base, utc_now


class GrantType:
    FULL_CONSULTATION = "FULL_CONSULTATION"         # Grants hospital/clinician access to hospital history
    PATIENT_RECORD_SHARE = "PATIENT_RECORD_SHARE"   # Explicit sharing of patient-uploaded record
    TEMPORARY_ACCESS = "TEMPORARY_ACCESS"           # Time-bound general access


class GrantStatus:
    ACTIVE = "ACTIVE"
    REVOKED = "REVOKED"
    EXPIRED = "EXPIRED"


class AccessGrant(Base):
    __tablename__ = "access_grants"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False, index=True)
    
    # Target entity granted access
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=True, index=True)
    clinician_id = Column(Integer, ForeignKey("clinicians.id"), nullable=True, index=True)
    record_id = Column(Integer, ForeignKey("medical_records.id"), nullable=True)  # Specific record or null for all authorized
    
    grant_type = Column(String(50), nullable=False)
    status = Column(String(30), default=GrantStatus.ACTIVE, nullable=False)
    
    granted_at = Column(DateTime, default=utc_now, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    revoked_at = Column(DateTime, nullable=True)
    notes = Column(String(255), nullable=True)

    # Relationships
    patient = relationship("Patient", back_populates="access_grants")
    hospital = relationship("Hospital")
    clinician = relationship("Clinician")
    record = relationship("MedicalRecord")


class EmergencySessionStatus:
    ACTIVE = "ACTIVE"
    EXPIRED = "EXPIRED"
    CLOSED = "CLOSED"
    EXTENDED = "EXTENDED"


class EmergencyReviewStatus:
    PENDING_REVIEW = "PENDING_REVIEW"
    AUDITED_LEGITIMATE = "AUDITED_LEGITIMATE"
    FLAGGED_SUSPICIOUS = "FLAGGED_SUSPICIOUS"


class EmergencySession(Base):
    __tablename__ = "emergency_sessions"

    id = Column(Integer, primary_key=True, index=True)
    session_token = Column(String(128), unique=True, index=True, nullable=False)
    
    clinician_id = Column(Integer, ForeignKey("clinicians.id"), nullable=False, index=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False, index=True)
    
    reason = Column(Text, nullable=False)  # Mandatory clinical justification
    status = Column(String(30), default=EmergencySessionStatus.ACTIVE, nullable=False)
    
    started_at = Column(DateTime, default=utc_now, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    review_target_deadline = Column(DateTime, nullable=False)  # Proposed 24-hour target
    
    extension_count = Column(Integer, default=0, nullable=False)
    extension_reason = Column(Text, nullable=True)
    records_accessed_count = Column(Integer, default=0, nullable=False)
    
    # Retrospective review
    reviewed_by_admin_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    review_status = Column(String(30), default=EmergencyReviewStatus.PENDING_REVIEW, nullable=False)
    review_notes = Column(Text, nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    
    patient_notified = Column(Boolean, default=True, nullable=False)
    notification_timestamp = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    clinician = relationship("Clinician", back_populates="emergency_sessions")
    hospital = relationship("Hospital", back_populates="emergency_sessions")
    patient = relationship("Patient", back_populates="emergency_sessions")
    reviewed_by_admin = relationship("User", foreign_keys=[reviewed_by_admin_id])
