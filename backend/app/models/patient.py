import datetime
from sqlalchemy import Column, Integer, String, Date, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base, utc_now


class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    patient_health_id = Column(String(64), unique=True, index=True, nullable=False)
    
    date_of_birth = Column(Date, nullable=False)
    gender = Column(String(20), nullable=False)
    blood_group = Column(String(10), nullable=True, default="UNKNOWN")
    
    emergency_contact_name = Column(String(255), nullable=True)
    emergency_contact_phone = Column(String(30), nullable=True)
    emergency_contact_relation = Column(String(50), nullable=True)
    
    known_allergies_summary = Column(Text, nullable=True, default="")
    emergency_sharing_policy = Column(String(50), default="HOSPITAL_ONLY", nullable=False)
    
    recovery_secret_hash = Column(String(255), nullable=True)
    card_security_token = Column(String(128), nullable=True)  # Secure randomized token for QR card
    
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    user = relationship("User", back_populates="patient_profile")
    medical_records = relationship("MedicalRecord", back_populates="patient", cascade="all, delete-orphan")
    medical_facts = relationship("MedicalFact", back_populates="patient", cascade="all, delete-orphan")
    access_grants = relationship("AccessGrant", back_populates="patient", cascade="all, delete-orphan")
    emergency_sessions = relationship("EmergencySession", back_populates="patient")
