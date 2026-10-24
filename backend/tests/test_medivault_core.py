import pytest
from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)


def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_admin_login():
    response = client.post("/api/v1/auth/login", json={
        "email": "admin@medivault.gov",
        "password": "Admin@123456"
    })
    assert response.status_code == 200
    data = response.json()
    assert data["role"] == "SYSTEM_ADMIN"
    assert "access_token" in data


def test_hospital_admin_and_clinician_login():
    # Apollo Hospital Admin
    res = client.post("/api/v1/auth/login", json={
        "email": "admin@apollohyderabad.org",
        "password": "Apollo@123456"
    })
    assert res.status_code == 200
    assert res.json()["role"] == "HOSPITAL_ADMIN"

    # Clinician Dr. Rajesh Sharma
    res_doc = client.post("/api/v1/auth/login", json={
        "email": "dr.sharma@apollohyderabad.org",
        "password": "Doctor@123456"
    })
    assert res_doc.status_code == 200
    assert res_doc.json()["role"] == "CLINICIAN"


def test_pending_hospital_cannot_login_until_verified():
    # Sunrise hospital is pending verification
    res = client.post("/api/v1/auth/login", json={
        "email": "admin@sunrisecare.in",
        "password": "Sunrise@123456"
    })
    assert res.status_code == 403
    assert "pending verification" in res.json()["detail"].lower()


def test_patient_records_source_separation():
    # Log in as patient Ramesh Kumar
    res_pat = client.post("/api/v1/auth/login", json={
        "email": "ramesh.kumar@example.com",
        "password": "Patient@123456"
    })
    pat_token = res_pat.json()["access_token"]
    headers = {"Authorization": f"Bearer {pat_token}"}

    # Fetch patient's portfolio
    res_records = client.get("/api/v1/records/patient/my-records", headers=headers)
    assert res_records.status_code == 200
    body = res_records.json()
    
    # Must have both hospital_records and patient_records in separate sections
    assert "hospital_records" in body
    assert "patient_records" in body
    assert len(body["hospital_records"]) >= 2
    assert len(body["patient_records"]) >= 1

    # Verify hospital records are tagged as HOSPITAL source
    for rec in body["hospital_records"]:
        assert rec["source_type"] == "HOSPITAL"
    # Verify patient record is tagged as PATIENT source
    for rec in body["patient_records"]:
        assert rec["source_type"] == "PATIENT"


def test_hospital_cannot_access_patient_without_consent_or_emergency():
    # Dr. Rajesh Sharma attempts to query patient records without consent or emergency token
    res_doc = client.post("/api/v1/auth/login", json={
        "email": "dr.sharma@apollohyderabad.org",
        "password": "Doctor@123456"
    })
    doc_token = res_doc.json()["access_token"]
    headers = {"Authorization": f"Bearer {doc_token}"}

    res = client.get("/api/v1/records/hospital/patient-records/MV-PAT-2026-104928", headers=headers)
    assert res.status_code == 403
    assert "Access Denied" in res.json()["detail"]


def test_emergency_break_glass_access_flow():
    # Dr. Rajesh Sharma initiates emergency access for unconscious patient
    res_doc = client.post("/api/v1/auth/login", json={
        "email": "dr.sharma@apollohyderabad.org",
        "password": "Doctor@123456"
    })
    doc_token = res_doc.json()["access_token"]
    headers = {"Authorization": f"Bearer {doc_token}"}

    emergency_req = {
        "patient_health_id": "MV-PAT-2026-104928",
        "reason": "Unconscious trauma patient admitted to Emergency Department following motor vehicle collision. Immediate access to clinical history required."
    }
    res_emg = client.post("/api/v1/emergency/initiate", json=emergency_req, headers=headers)
    assert res_emg.status_code == 200
    emg_data = res_emg.json()
    assert emg_data["status"] == "ACTIVE"
    session_token = emg_data["session_token"]

    # Now Dr. Sharma views records with emergency_token
    res_view = client.get(
        f"/api/v1/records/hospital/patient-records/MV-PAT-2026-104928?emergency_token={session_token}",
        headers=headers
    )
    assert res_view.status_code == 200
    view_data = res_view.json()
    assert view_data["is_emergency_session"] is True
    records = view_data["records"]
    assert len(records) >= 2

    # CRITICAL CHECK: In emergency break-glass, hospital records across ALL participating hospitals are accessible,
    # but private patient-uploaded documents are NOT included by default!
    for r in records:
        assert r["source_type"] == "HOSPITAL"

    # Emergency session is read-only: Attempting to upload using an emergency token or without proper permission is handled
    # Close emergency session
    res_close = client.post(f"/api/v1/emergency/close/{session_token}", headers=headers)
    assert res_close.status_code == 200


def test_drug_safety_checker():
    # Test allergy detection (Patient Ramesh Kumar is allergic to Penicillin)
    res_doc = client.post("/api/v1/auth/login", json={
        "email": "dr.sharma@apollohyderabad.org",
        "password": "Doctor@123456"
    })
    doc_token = res_doc.json()["access_token"]
    headers = {"Authorization": f"Bearer {doc_token}"}

    # Attempting to check Amoxicillin prescription
    res_safety = client.post("/api/v1/ai/safety-check", json={
        "patient_health_id": "MV-PAT-2026-104928",
        "candidate_medication": "Amoxicillin 500mg"
    }, headers=headers)
    assert res_safety.status_code == 200
    safety_body = res_safety.json()
    assert safety_body["status"] == "DANGER"
    assert any(a["type"] == "ALLERGY_CONFLICT" for a in safety_body["alerts"])


def test_medical_terminology_explainer():
    res = client.get("/api/v1/ai/explain/hypertension")
    assert res.status_code == 200
    data = res.json()
    assert "simple_english" in data
    assert "telugu" in data
    assert "రక్తపోటు" in data["telugu"]
