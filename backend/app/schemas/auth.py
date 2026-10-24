import datetime
from pydantic import BaseModel, EmailStr, Field
from typing import Optional, Dict, Any


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user_id: int
    full_name: str
    email: str
    profile: Optional[Dict[str, Any]] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class PatientRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2)
    phone_number: str = Field(..., min_length=10)
    date_of_birth: datetime.date
    gender: str = Field(..., pattern="^(MALE|FEMALE|OTHER)$")
    blood_group: Optional[str] = "UNKNOWN"
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    emergency_contact_relation: Optional[str] = None
    recovery_secret: str = Field(..., description="Answer to security verification question for account recovery")


class HospitalRegisterRequest(BaseModel):
    name: str = Field(..., min_length=3)
    nin: str = Field(..., min_length=5, description="National Identification Number for Health Facilities")
    address: str
    city: str
    state: str
    pincode: str
    official_email: EmailStr
    official_phone: str
    admin_full_name: str
    admin_password: str = Field(..., min_length=8)


class ClinicianCreateRequest(BaseModel):
    full_name: str
    email: EmailStr
    password: str = Field(..., min_length=8)
    phone_number: Optional[str] = None
    license_number: str = Field(..., description="State/National Medical Council Registration Number")
    specialization: str
    department: str


class PasswordRecoveryRequest(BaseModel):
    email: EmailStr
    phone_number: str
    recovery_secret: str
    new_password: str = Field(..., min_length=6)


class UserProfileResponse(BaseModel):
    id: int
    email: str
    full_name: str
    phone_number: Optional[str]
    role: str
    status: str
    profile: Optional[Dict[str, Any]] = None
