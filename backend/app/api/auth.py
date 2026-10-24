import random
import string
import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import (
    verify_password, get_password_hash, create_access_token,
    get_current_active_user, get_current_user
)
from backend.app.models.user import User, UserRole, UserStatus
from backend.app.models.hospital import Hospital, HospitalVerificationStatus, Clinician
from backend.app.models.patient import Patient
from backend.app.models.audit_log import AuditEventType, AuditSeverity
from backend.app.services.audit import log_audit
from backend.app.schemas.auth import (
    Token, LoginRequest, PatientRegisterRequest, HospitalRegisterRequest,
    PasswordRecoveryRequest, UserProfileResponse
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def generate_patient_health_id() -> str:
    year = datetime.datetime.now(datetime.timezone.utc).year
    digits = ''.join(random.choices(string.digits, k=6))
    return f"MV-PAT-{year}-{digits}"


def generate_card_token() -> str:
    return "card_" + "".join(random.choices(string.ascii_letters + string.digits, k=32))


@router.post("/register/patient", response_model=Token)
def register_patient(payload: PatientRegisterRequest, db: Session = Depends(get_db)):
    # Check if email exists
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists."
        )

    # Create User
    user = User(
        email=payload.email.lower(),
        hashed_password=get_password_hash(payload.password),
        full_name=payload.full_name,
        phone_number=payload.phone_number,
        role=UserRole.PATIENT,
        status=UserStatus.ACTIVE
    )
    db.add(user)
    db.flush()

    # Generate unique Patient Health ID
    ph_id = generate_patient_health_id()
    while db.query(Patient).filter(Patient.patient_health_id == ph_id).first():
        ph_id = generate_patient_health_id()

    # Create Patient profile
    patient = Patient(
        user_id=user.id,
        patient_health_id=ph_id,
        date_of_birth=payload.date_of_birth,
        gender=payload.gender,
        blood_group=payload.blood_group or "UNKNOWN",
        emergency_contact_name=payload.emergency_contact_name,
        emergency_contact_phone=payload.emergency_contact_phone,
        emergency_contact_relation=payload.emergency_contact_relation,
        recovery_secret_hash=get_password_hash(payload.recovery_secret.strip().lower()),
        card_security_token=generate_card_token()
    )
    db.add(patient)
    db.commit()
    db.refresh(user)
    db.refresh(patient)

    log_audit(
        db=db,
        event_type=AuditEventType.LOGIN_SUCCESS,
        action_details=f"Patient registered successfully: {ph_id}",
        user=user,
        patient_id=patient.id
    )

    token = create_access_token(data={"sub": str(user.id), "role": user.role})
    return {
        "access_token": token,
        "token_type": "bearer",
        "role": user.role,
        "user_id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "profile": {
            "patient_id": patient.id,
            "patient_health_id": patient.patient_health_id,
            "blood_group": patient.blood_group,
            "date_of_birth": patient.date_of_birth.isoformat(),
            "emergency_sharing_policy": patient.emergency_sharing_policy,
            "card_security_token": patient.card_security_token
        }
    }


@router.post("/register/hospital")
def register_hospital(payload: HospitalRegisterRequest, db: Session = Depends(get_db)):
    # Check email
    existing_user = db.query(User).filter(User.email == payload.official_email.lower()).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this official email already exists."
        )

    # Check NIN uniqueness
    nin_clean = payload.nin.strip().upper()
    existing_nin = db.query(Hospital).filter(Hospital.nin == nin_clean).first()
    if existing_nin:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A health facility with this National Identification Number (NIN) is already registered."
        )

    # Create Hospital Admin User (PENDING until verified by System Admin)
    user = User(
        email=payload.official_email.lower(),
        hashed_password=get_password_hash(payload.admin_password),
        full_name=payload.admin_full_name,
        phone_number=payload.official_phone,
        role=UserRole.HOSPITAL_ADMIN,
        status=UserStatus.PENDING_VERIFICATION
    )
    db.add(user)
    db.flush()

    # Create Hospital entry
    hospital = Hospital(
        name=payload.name,
        nin=nin_clean,
        address=payload.address,
        city=payload.city,
        state=payload.state,
        pincode=payload.pincode,
        official_email=payload.official_email.lower(),
        official_phone=payload.official_phone,
        admin_user_id=user.id,
        verification_status=HospitalVerificationStatus.PENDING
    )
    db.add(hospital)
    db.commit()
    db.refresh(hospital)

    log_audit(
        db=db,
        event_type="HOSPITAL_REGISTRATION_SUBMITTED",
        action_details=f"Hospital registration submitted for '{hospital.name}' (NIN: {hospital.nin}). Awaiting administrator verification.",
        user=user,
        hospital_id=hospital.id
    )

    return {
        "message": "Hospital registration submitted successfully. Your facility account is pending administrator verification.",
        "hospital_id": hospital.id,
        "nin": hospital.nin,
        "status": hospital.verification_status
    }


@router.post("/login", response_model=Token)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        log_audit(
            db=db,
            event_type=AuditEventType.LOGIN_FAILURE,
            severity=AuditSeverity.WARNING,
            action_details=f"Failed login attempt for email {payload.email.lower()}",
            user_email=payload.email.lower(),
            success=False
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    # Check status
    if user.status == UserStatus.PENDING_VERIFICATION:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your hospital facility account is pending verification by the platform administrator."
        )
    if user.status != UserStatus.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated or suspended."
        )

    profile_data = {}
    if user.role == UserRole.PATIENT:
        p = user.patient_profile
        if p:
            profile_data = {
                "patient_id": p.id,
                "patient_health_id": p.patient_health_id,
                "blood_group": p.blood_group,
                "date_of_birth": p.date_of_birth.isoformat(),
                "emergency_sharing_policy": p.emergency_sharing_policy,
                "card_security_token": p.card_security_token
            }
    elif user.role == UserRole.HOSPITAL_ADMIN:
        h = user.hospital_profile
        if h:
            profile_data = {
                "hospital_id": h.id,
                "hospital_name": h.name,
                "nin": h.nin,
                "verification_status": h.verification_status
            }
    elif user.role == UserRole.CLINICIAN:
        c = user.clinician_profile
        if not c or c.is_active != 1:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Clinician affiliation is inactive. Contact your hospital administrator."
            )
        h = c.hospital
        if not h or h.verification_status != HospitalVerificationStatus.VERIFIED:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Affiliated hospital is not verified."
            )
        profile_data = {
            "clinician_id": c.id,
            "hospital_id": c.hospital_id,
            "hospital_name": h.name,
            "license_number": c.license_number,
            "specialization": c.specialization,
            "department": c.department
        }

    token = create_access_token(data={"sub": str(user.id), "role": user.role})

    log_audit(
        db=db,
        event_type=AuditEventType.LOGIN_SUCCESS,
        action_details=f"Successful login by {user.role}: {user.email}",
        user=user
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "role": user.role,
        "user_id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "profile": profile_data
    }


@router.get("/me", response_model=UserProfileResponse)
def get_current_profile(current_user: User = Depends(get_current_active_user)):
    profile_data = {}
    if current_user.role == UserRole.PATIENT and current_user.patient_profile:
        p = current_user.patient_profile
        profile_data = {
            "patient_id": p.id,
            "patient_health_id": p.patient_health_id,
            "blood_group": p.blood_group,
            "date_of_birth": p.date_of_birth.isoformat(),
            "emergency_sharing_policy": p.emergency_sharing_policy,
            "card_security_token": p.card_security_token,
            "emergency_contact_name": p.emergency_contact_name,
            "emergency_contact_phone": p.emergency_contact_phone,
            "emergency_contact_relation": p.emergency_contact_relation
        }
    elif current_user.role == UserRole.HOSPITAL_ADMIN and current_user.hospital_profile:
        h = current_user.hospital_profile
        profile_data = {
            "hospital_id": h.id,
            "hospital_name": h.name,
            "nin": h.nin,
            "verification_status": h.verification_status,
            "city": h.city,
            "state": h.state
        }
    elif current_user.role == UserRole.CLINICIAN and current_user.clinician_profile:
        c = current_user.clinician_profile
        profile_data = {
            "clinician_id": c.id,
            "hospital_id": c.hospital_id,
            "hospital_name": c.hospital.name if c.hospital else "",
            "license_number": c.license_number,
            "specialization": c.specialization,
            "department": c.department
        }

    return {
        "id": current_user.id,
        "email": current_user.email,
        "full_name": current_user.full_name,
        "phone_number": current_user.phone_number,
        "role": current_user.role,
        "status": current_user.status,
        "profile": profile_data
    }


@router.post("/recover-account")
def recover_account(payload: PasswordRecoveryRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or user.role != UserRole.PATIENT or not user.patient_profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient account not found or recovery criteria did not match."
        )

    patient = user.patient_profile
    if user.phone_number != payload.phone_number.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification details did not match our records."
        )

    if not patient.recovery_secret_hash or not verify_password(payload.recovery_secret.strip().lower(), patient.recovery_secret_hash):
        log_audit(
            db=db,
            event_type=AuditEventType.ACCESS_DENIED,
            severity=AuditSeverity.WARNING,
            action_details=f"Failed identity verification for account recovery: {user.email}",
            user=user,
            patient_id=patient.id,
            success=False
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Security recovery answer is incorrect."
        )

    user.hashed_password = get_password_hash(payload.new_password)
    db.commit()

    log_audit(
        db=db,
        event_type="ACCOUNT_PASSWORD_RECOVERED",
        severity=AuditSeverity.INFO,
        action_details=f"Account password reset via verified identity recovery for {user.email}",
        user=user,
        patient_id=patient.id
    )

    return {"message": "Password successfully reset. You may now log in with your new credentials."}
