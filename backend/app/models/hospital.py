import datetime
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base, utc_now


class HospitalVerificationStatus:
    PENDING = "PENDING"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"


class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    nin = Column(String(64), unique=True, index=True, nullable=False)  # National Identification Number
    address = Column(Text, nullable=False)
    city = Column(String(100), nullable=False)
    state = Column(String(100), nullable=False)
    pincode = Column(String(20), nullable=False)
    official_email = Column(String(255), nullable=False)
    official_phone = Column(String(30), nullable=False)
    admin_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    verification_status = Column(String(30), default=HospitalVerificationStatus.PENDING, nullable=False)
    verified_at = Column(DateTime, nullable=True)
    verified_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    rejection_reason = Column(Text, nullable=True)
    
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    admin_user = relationship("User", foreign_keys=[admin_user_id], back_populates="hospital_profile")
    clinicians = relationship("Clinician", back_populates="hospital", cascade="all, delete-orphan")
    medical_records = relationship("MedicalRecord", back_populates="hospital")
    emergency_sessions = relationship("EmergencySession", back_populates="hospital")


class Clinician(Base):
    __tablename__ = "clinicians"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False)
    license_number = Column(String(64), nullable=False)
    specialization = Column(String(128), nullable=False)
    department = Column(String(128), nullable=False)
    is_active = Column(Integer, default=1, nullable=False)  # 1 = active, 0 = inactive
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    user = relationship("User", back_populates="clinician_profile")
    hospital = relationship("Hospital", back_populates="clinicians")
    uploaded_records = relationship("MedicalRecord", back_populates="clinician")
    emergency_sessions = relationship("EmergencySession", back_populates="clinician")
