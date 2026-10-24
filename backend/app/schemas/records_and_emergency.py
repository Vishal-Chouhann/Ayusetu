import datetime
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List, Dict, Any


class MedicalRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    patient_health_id: Optional[str] = None
    source_type: str
    hospital_id: Optional[int] = None
    hospital_name: Optional[str] = None
    clinician_id: Optional[int] = None
    clinician_name: Optional[str] = None
    record_type: str
    title: str
    description: Optional[str] = None
    record_date: datetime.date
    file_name: str
    file_size: int
    mime_type: str
    file_hash: str
    is_amendment: bool
    amends_record_id: Optional[int] = None
    amendment_reason: Optional[str] = None
    created_at: datetime.datetime


class AmendmentCreateRequest(BaseModel):
    original_record_id: int
    amendment_reason: str = Field(..., min_length=10)
    title: str
    description: Optional[str] = None
    record_date: Optional[datetime.date] = None


class MedicalFactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    record_id: Optional[int] = None
    category: str
    name: str
    detail: Optional[str] = None
    value: Optional[str] = None
    unit: Optional[str] = None
    status: str
    provenance: str
    verified_by_clinician_id: Optional[int] = None
    verified_by_name: Optional[str] = None
    verified_at: Optional[datetime.datetime] = None
    created_at: datetime.datetime


class FactVerifyRequest(BaseModel):
    status: Optional[str] = "ACTIVE"
    name: Optional[str] = None
    value: Optional[str] = None
    detail: Optional[str] = None


class FactCreateRequest(BaseModel):
    patient_id: int
    record_id: Optional[int] = None
    category: str = Field(..., pattern="^(DIAGNOSIS|MEDICATION|ALLERGY|TEST_RESULT|VITAL)$")
    name: str
    detail: Optional[str] = None
    value: Optional[str] = None
    unit: Optional[str] = None
    status: str = "ACTIVE"


class EmergencyAccessInitiateRequest(BaseModel):
    patient_health_id: str = Field(..., description="Internal Patient Health ID (e.g. MV-PAT-...)")
    reason: str = Field(..., min_length=15, description="Mandatory detailed clinical emergency justification")


class EmergencyAccessExtendRequest(BaseModel):
    reauth_password: str
    extension_reason: str = Field(..., min_length=10)


class EmergencySessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    session_token: str
    clinician_id: int
    clinician_name: str
    hospital_id: int
    hospital_name: str
    patient_id: int
    patient_health_id: str
    patient_name: str
    reason: str
    status: str
    started_at: datetime.datetime
    expires_at: datetime.datetime
    review_target_deadline: datetime.datetime
    extension_count: int
    records_accessed_count: int
    review_status: str
    review_notes: Optional[str] = None
    patient_notified: bool


class EmergencyReviewRequest(BaseModel):
    review_status: str = Field(..., pattern="^(AUDITED_LEGITIMATE|FLAGGED_SUSPICIOUS)$")
    review_notes: str = Field(..., min_length=5)


class AccessGrantCreateRequest(BaseModel):
    patient_id: Optional[int] = None
    hospital_id: Optional[int] = None
    clinician_id: Optional[int] = None
    record_id: Optional[int] = None  # None = full consultation access to hospital records
    grant_type: str = "FULL_CONSULTATION"
    duration_hours: int = Field(default=24, ge=1, le=720)
    notes: Optional[str] = None


class AccessGrantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    hospital_id: Optional[int]
    hospital_name: Optional[str]
    clinician_id: Optional[int]
    clinician_name: Optional[str]
    record_id: Optional[int]
    record_title: Optional[str]
    grant_type: str
    status: str
    granted_at: datetime.datetime
    expires_at: datetime.datetime
    notes: Optional[str]


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_type: str
    severity: str
    user_id: Optional[int]
    user_email: Optional[str]
    user_role: Optional[str]
    patient_id: Optional[int]
    hospital_id: Optional[int]
    record_id: Optional[int]
    emergency_session_id: Optional[int]
    action_details: str
    success: bool
    created_at: datetime.datetime


class HospitalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    nin: str
    address: str
    city: str
    state: str
    pincode: str
    official_email: str
    official_phone: str
    verification_status: str
    verified_at: Optional[datetime.datetime]
    rejection_reason: Optional[str]
    created_at: datetime.datetime


class ClinicianOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    full_name: str
    email: str
    hospital_id: int
    hospital_name: str
    license_number: str
    specialization: str
    department: str
    is_active: bool
    created_at: datetime.datetime


class PatientOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_health_id: str
    full_name: str
    email: str
    phone_number: Optional[str]
    date_of_birth: datetime.date
    gender: str
    blood_group: Optional[str]
    emergency_contact_name: Optional[str]
    emergency_contact_phone: Optional[str]
    emergency_contact_relation: Optional[str]
    emergency_sharing_policy: str
    card_security_token: Optional[str]
    created_at: datetime.datetime
