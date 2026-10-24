from typing import List, Optional
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import get_current_active_user
from backend.app.models.user import User, UserRole
from backend.app.models.patient import Patient
from backend.app.models.medical_record import MedicalRecord, MedicalFact, FactProvenance, RecordSourceType
from backend.app.models.access_and_emergency import EmergencySession, AccessGrant, GrantStatus
from backend.app.services.ocr_ai import ocr_ai_service
from backend.app.services.drug_safety import drug_safety_service
from backend.app.services.explainer import explainer_service
from backend.app.services.audit import log_audit
from backend.app.schemas.records_and_emergency import MedicalFactOut, FactVerifyRequest, FactCreateRequest

router = APIRouter(prefix="/ai", tags=["Innovation & AI Clinical Services"])


class SafetyCheckRequest(BaseModel):
    patient_health_id: str
    candidate_medication: Optional[str] = None


class TermExplainRequest(BaseModel):
    term: str


# -------------------------------------------------------------
# 1. AI MEDICAL HISTORY SUMMARY & TIMELINE
# -------------------------------------------------------------
@router.get("/summary/{patient_health_id}")
def get_ai_patient_summary(
    patient_health_id: str,
    emergency_token: Optional[str] = None,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    patient = db.query(Patient).filter(Patient.patient_health_id == patient_health_id.strip()).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    # Authorization check
    if current_user.role == UserRole.PATIENT:
        if not current_user.patient_profile or current_user.patient_profile.id != patient.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    elif current_user.role == UserRole.CLINICIAN:
        clinician = current_user.clinician_profile
        # Must have active grant or emergency session
        is_auth = False
        if emergency_token:
            es = db.query(EmergencySession).filter(
                EmergencySession.session_token == emergency_token,
                EmergencySession.clinician_id == clinician.id,
                EmergencySession.patient_id == patient.id,
                EmergencySession.status.in_(["ACTIVE", "EXTENDED"])
            ).first()
            if es:
                is_auth = True
        else:
            g = db.query(AccessGrant).filter(
                AccessGrant.patient_id == patient.id,
                AccessGrant.status == GrantStatus.ACTIVE,
                (AccessGrant.clinician_id == clinician.id) | (AccessGrant.hospital_id == clinician.hospital_id)
            ).first()
            if g:
                is_auth = True
        if not is_auth:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied: Clinical authorization required")
    elif current_user.role == UserRole.SYSTEM_ADMIN:
        # Administrators are restricted from viewing patient medical summaries
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Platform administrators are restricted from patient medical summaries")

    records = db.query(MedicalRecord).filter(MedicalRecord.patient_id == patient.id).all()
    facts = db.query(MedicalFact).filter(MedicalFact.patient_id == patient.id).all()

    summary_result = ocr_ai_service.generate_medical_history_summary(
        patient_profile=patient,
        records=records,
        facts=facts
    )

    return summary_result


# -------------------------------------------------------------
# 2. MEDICATION SAFETY & INTERACTION EVALUATION
# -------------------------------------------------------------
@router.post("/safety-check")
def check_medication_safety(
    payload: SafetyCheckRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    patient = db.query(Patient).filter(Patient.patient_health_id == payload.patient_health_id.strip()).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    # Fetch active medications and allergies
    med_facts = db.query(MedicalFact).filter(
        MedicalFact.patient_id == patient.id,
        MedicalFact.category == "MEDICATION",
        MedicalFact.status == "ACTIVE"
    ).all()
    allergy_facts = db.query(MedicalFact).filter(
        MedicalFact.patient_id == patient.id,
        MedicalFact.category == "ALLERGY",
        MedicalFact.status == "ACTIVE"
    ).all()

    current_meds = [m.name for m in med_facts]
    allergies = [a.name for a in allergy_facts]
    if patient.known_allergies_summary:
        allergies.append(patient.known_allergies_summary)

    safety_report = drug_safety_service.evaluate_safety(
        current_medications=current_meds,
        allergies=allergies,
        candidate_medication=payload.candidate_medication or ""
    )

    return safety_report


# -------------------------------------------------------------
# 3. MEDICAL TERMINOLOGY EXPLAINER (English + Telugu)
# -------------------------------------------------------------
@router.get("/explain/{term}")
def explain_medical_term(term: str):
    explanation = explainer_service.explain_term(term)
    if not explanation:
        return {
            "term": term,
            "simple_english": f"Medical term '{term}'. Consult your physician or pharmacist for clinical interpretation.",
            "telugu": f"వైద్య పదం '{term}'. ఖచ్చితమైన సమాచారం కోసం మీ వైద్యుడిని సంప్రదించండి.",
            "disclaimer": "Educational terminology dictionary for patients. Always consult your treating doctor."
        }
    return explanation


@router.get("/explanations/all")
def get_all_explanations():
    return explainer_service.get_all_explanations()


# -------------------------------------------------------------
# 4. MEDICAL FACTS EXTRACTION VERIFICATION & CORRECTION
# -------------------------------------------------------------
@router.post("/facts/{fact_id}/verify")
def verify_medical_fact(
    fact_id: int,
    payload: FactVerifyRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Clinician verification of an AI-extracted medical fact.
    Ensures humans remain in the loop for clinical decisions.
    """
    if current_user.role != UserRole.CLINICIAN or not current_user.clinician_profile:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only clinicians can formally verify extracted facts")

    clinician = current_user.clinician_profile
    fact = db.query(MedicalFact).filter(MedicalFact.id == fact_id).first()
    if not fact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medical fact not found")

    fact.provenance = FactProvenance.VERIFIED
    fact.verified_by_clinician_id = clinician.id
    fact.verified_at = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    if payload.status:
        fact.status = payload.status
    if payload.name:
        fact.name = payload.name
    if payload.value is not None:
        fact.value = payload.value
    if payload.detail is not None:
        fact.detail = payload.detail

    db.commit()
    db.refresh(fact)

    log_audit(
        db=db,
        event_type="FACT_VERIFIED",
        action_details=f"Fact #{fact.id} ('{fact.name}') verified by Clinician Dr. {current_user.full_name}",
        user=current_user,
        patient_id=fact.patient_id,
        clinician_id=clinician.id
    )

    return {"message": "Fact successfully verified and attributed.", "fact_id": fact.id, "provenance": fact.provenance}
