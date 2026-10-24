import datetime
from typing import List, Optional
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import get_current_active_user
from backend.app.models.user import User, UserRole
from backend.app.models.patient import Patient
from backend.app.models.hospital import Hospital
from backend.app.models.access_and_emergency import (
    AccessGrant, GrantStatus, GrantType, EmergencySession
)
from backend.app.models.audit_log import AuditEventType, AuditSeverity, AuditLog
from backend.app.services.audit import log_audit
from backend.app.schemas.records_and_emergency import (
    PatientOut, AccessGrantCreateRequest, AccessGrantOut, EmergencySessionOut
)

router = APIRouter(prefix="/patients", tags=["Patient Services"])


class PatientProfileUpdateRequest(BaseModel):
    blood_group: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    emergency_contact_relation: Optional[str] = None
    emergency_sharing_policy: Optional[str] = None


@router.get("/profile", response_model=PatientOut)
def get_patient_profile(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.PATIENT or not current_user.patient_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only patients can access their patient profile")

    p = current_user.patient_profile
    return {
        "id": p.id,
        "patient_health_id": p.patient_health_id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "phone_number": current_user.phone_number,
        "date_of_birth": p.date_of_birth,
        "gender": p.gender,
        "blood_group": p.blood_group,
        "emergency_contact_name": p.emergency_contact_name,
        "emergency_contact_phone": p.emergency_contact_phone,
        "emergency_contact_relation": p.emergency_contact_relation,
        "emergency_sharing_policy": p.emergency_sharing_policy,
        "card_security_token": p.card_security_token,
        "created_at": p.created_at
    }


@router.put("/profile", response_model=PatientOut)
def update_patient_profile(
    payload: PatientProfileUpdateRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.PATIENT or not current_user.patient_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only patients can update their profile")

    p = current_user.patient_profile
    if payload.blood_group is not None:
        p.blood_group = payload.blood_group
    if payload.emergency_contact_name is not None:
        p.emergency_contact_name = payload.emergency_contact_name
    if payload.emergency_contact_phone is not None:
        p.emergency_contact_phone = payload.emergency_contact_phone
    if payload.emergency_contact_relation is not None:
        p.emergency_contact_relation = payload.emergency_contact_relation
    if payload.emergency_sharing_policy is not None:
        if payload.emergency_sharing_policy in ["HOSPITAL_ONLY", "ALL_RECORDS_ON_EMERGENCY", "RESTRICTED"]:
            p.emergency_sharing_policy = payload.emergency_sharing_policy

    db.commit()
    db.refresh(p)

    log_audit(
        db=db,
        event_type="PROFILE_UPDATED",
        action_details=f"Patient {p.patient_health_id} updated profile details and emergency sharing policy: {p.emergency_sharing_policy}",
        user=current_user,
        patient_id=p.id
    )

    return {
        "id": p.id,
        "patient_health_id": p.patient_health_id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "phone_number": current_user.phone_number,
        "date_of_birth": p.date_of_birth,
        "gender": p.gender,
        "blood_group": p.blood_group,
        "emergency_contact_name": p.emergency_contact_name,
        "emergency_contact_phone": p.emergency_contact_phone,
        "emergency_contact_relation": p.emergency_contact_relation,
        "emergency_sharing_policy": p.emergency_sharing_policy,
        "card_security_token": p.card_security_token,
        "created_at": p.created_at
    }


@router.get("/emergency-history")
def get_patient_emergency_access_history(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Transparency feature: Patient can view any emergency break-glass sessions
    initiated on their account, including clinician, hospital, reason, and time.
    """
    if current_user.role != UserRole.PATIENT or not current_user.patient_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only patients can view their emergency history")

    p = current_user.patient_profile
    sessions = db.query(EmergencySession).filter(
        EmergencySession.patient_id == p.id
    ).order_by(EmergencySession.started_at.desc()).all()

    return [
        {
            "id": s.id,
            "hospital_name": s.hospital.name if s.hospital else "Unknown Hospital",
            "clinician_name": s.clinician.user.full_name if s.clinician and s.clinician.user else "Unknown Clinician",
            "reason": s.reason,
            "status": s.status,
            "started_at": s.started_at.isoformat(),
            "expires_at": s.expires_at.isoformat(),
            "extension_count": s.extension_count,
            "records_accessed_count": s.records_accessed_count,
            "patient_notified": s.patient_notified
        }
        for s in sessions
    ]


# -------------------------------------------------------------
# ACCESS GRANTS (CONSENT MANAGEMENT)
# -------------------------------------------------------------
@router.post("/grants", response_model=AccessGrantOut)
def create_access_grant(
    payload: AccessGrantCreateRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.PATIENT or not current_user.patient_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only patients can grant access permissions")

    patient = current_user.patient_profile
    now = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    expires_at = now + datetime.timedelta(hours=payload.duration_hours)

    grant = AccessGrant(
        patient_id=patient.id,
        hospital_id=payload.hospital_id,
        clinician_id=payload.clinician_id,
        record_id=payload.record_id,
        grant_type=payload.grant_type,
        status=GrantStatus.ACTIVE,
        granted_at=now,
        expires_at=expires_at,
        notes=payload.notes
    )
    db.add(grant)
    db.commit()
    db.refresh(grant)

    log_audit(
        db=db,
        event_type=AuditEventType.PERMISSION_GRANTED,
        action_details=f"Patient {patient.patient_health_id} created access grant #{grant.id} for Hospital #{payload.hospital_id or 'All'} / Clinician #{payload.clinician_id or 'All'} for {payload.duration_hours}h",
        user=current_user,
        patient_id=patient.id,
        hospital_id=payload.hospital_id,
        clinician_id=payload.clinician_id,
        record_id=payload.record_id
    )

    return {
        "id": grant.id,
        "patient_id": grant.patient_id,
        "hospital_id": grant.hospital_id,
        "hospital_name": grant.hospital.name if grant.hospital else None,
        "clinician_id": grant.clinician_id,
        "clinician_name": grant.clinician.user.full_name if grant.clinician and grant.clinician.user else None,
        "record_id": grant.record_id,
        "record_title": grant.record.title if grant.record else None,
        "grant_type": grant.grant_type,
        "status": grant.status,
        "granted_at": grant.granted_at,
        "expires_at": grant.expires_at,
        "notes": grant.notes
    }


@router.get("/grants", response_model=List[AccessGrantOut])
def get_my_grants(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.PATIENT or not current_user.patient_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only patients can view their access grants")

    patient = current_user.patient_profile
    grants = db.query(AccessGrant).filter(
        AccessGrant.patient_id == patient.id
    ).order_by(AccessGrant.granted_at.desc()).all()

    now = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    results = []
    for g in grants:
        # Auto expire status display
        curr_status = g.status
        if curr_status == GrantStatus.ACTIVE and g.expires_at < now:
            curr_status = GrantStatus.EXPIRED

        results.append({
            "id": g.id,
            "patient_id": g.patient_id,
            "hospital_id": g.hospital_id,
            "hospital_name": g.hospital.name if g.hospital else None,
            "clinician_id": g.clinician_id,
            "clinician_name": g.clinician.user.full_name if g.clinician and g.clinician.user else None,
            "record_id": g.record_id,
            "record_title": g.record.title if g.record else None,
            "grant_type": g.grant_type,
            "status": curr_status,
            "granted_at": g.granted_at,
            "expires_at": g.expires_at,
            "notes": g.notes
        })
    return results


@router.post("/grants/{grant_id}/revoke")
def revoke_access_grant(
    grant_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if current_user.role != UserRole.PATIENT or not current_user.patient_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only patients can revoke access grants")

    patient = current_user.patient_profile
    grant = db.query(AccessGrant).filter(
        AccessGrant.id == grant_id,
        AccessGrant.patient_id == patient.id
    ).first()

    if not grant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Access grant not found")

    grant.status = GrantStatus.REVOKED
    grant.revoked_at = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    db.commit()

    log_audit(
        db=db,
        event_type=AuditEventType.PERMISSION_REVOKED,
        action_details=f"Patient {patient.patient_health_id} revoked access grant #{grant.id}",
        user=current_user,
        patient_id=patient.id,
        hospital_id=grant.hospital_id,
        clinician_id=grant.clinician_id
    )

    return {"message": "Access grant revoked successfully."}
