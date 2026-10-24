import datetime
from sqlalchemy import Column, Integer, String, Boolean, Date, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base, utc_now


class RecordSourceType:
    HOSPITAL = "HOSPITAL"
    PATIENT = "PATIENT"


class RecordType:
    PRESCRIPTION = "PRESCRIPTION"
    LAB_RESULT = "LAB_RESULT"
    DIAGNOSIS = "DIAGNOSIS"
    SCAN_IMAGING = "SCAN_IMAGING"
    DISCHARGE_SUMMARY = "DISCHARGE_SUMMARY"
    TREATMENT_REPORT = "TREATMENT_REPORT"
    PERSONAL_DOCUMENT = "PERSONAL_DOCUMENT"


class MedicalRecord(Base):
    __tablename__ = "medical_records"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False, index=True)
    
    # Source separation: HOSPITAL or PATIENT
    source_type = Column(String(30), nullable=False, index=True)
    
    # Upload context (mandatory for HOSPITAL, nullable for PATIENT)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=True, index=True)
    clinician_id = Column(Integer, ForeignKey("clinicians.id"), nullable=True)
    
    record_type = Column(String(50), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    record_date = Column(Date, nullable=False, default=datetime.date.today)
    
    # Secure storage references (private key on disk or cloud object storage)
    file_path = Column(String(512), nullable=False)
    file_name = Column(String(255), nullable=False)
    file_size = Column(Integer, nullable=False)
    mime_type = Column(String(100), nullable=False)
    file_hash = Column(String(64), nullable=False)  # SHA-256 for integrity verification
    
    # Immutable amendment trail (hospitals cannot mutate past records, only amend)
    is_amendment = Column(Boolean, default=False, nullable=False)
    amends_record_id = Column(Integer, ForeignKey("medical_records.id"), nullable=True)
    amendment_reason = Column(Text, nullable=True)
    
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    patient = relationship("Patient", back_populates="medical_records")
    hospital = relationship("Hospital", back_populates="medical_records")
    clinician = relationship("Clinician", back_populates="uploaded_records")
    facts = relationship("MedicalFact", back_populates="record", cascade="all, delete-orphan")
    amended_records = relationship("MedicalRecord", backref="original_record", remote_side=[id])


class FactCategory:
    DIAGNOSIS = "DIAGNOSIS"
    MEDICATION = "MEDICATION"
    ALLERGY = "ALLERGY"
    TEST_RESULT = "TEST_RESULT"
    VITAL = "VITAL"


class FactProvenance:
    VERIFIED = "VERIFIED"                       # Clinician-verified
    PATIENT_ENTERED = "PATIENT_ENTERED"         # Entered manually by patient
    UNVERIFIED_AI_EXTRACTED = "UNVERIFIED_AI_EXTRACTED"  # Extracted by OCR/AI, awaiting verification


class MedicalFact(Base):
    __tablename__ = "medical_facts"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False, index=True)
    record_id = Column(Integer, ForeignKey("medical_records.id"), nullable=True, index=True)
    
    category = Column(String(50), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    detail = Column(Text, nullable=True)
    value = Column(String(100), nullable=True)
    unit = Column(String(50), nullable=True)
    status = Column(String(50), default="ACTIVE", nullable=False)  # ACTIVE, RESOLVED, DISCONTINUED
    
    provenance = Column(String(50), default=FactProvenance.UNVERIFIED_AI_EXTRACTED, nullable=False)
    verified_by_clinician_id = Column(Integer, ForeignKey("clinicians.id"), nullable=True)
    verified_at = Column(DateTime, nullable=True)
    
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    patient = relationship("Patient", back_populates="medical_facts")
    record = relationship("MedicalRecord", back_populates="facts")
    verified_by_clinician = relationship("Clinician", foreign_keys=[verified_by_clinician_id])
