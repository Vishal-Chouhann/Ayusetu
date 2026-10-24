import sys
import datetime
from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

def run_e2e_verification():
    print("=" * 70)
    print("STARTING MEDIVAULT COMPREHENSIVE END-TO-END VERIFICATION")
    print("=" * 70)

    # 1. Health & SPA Route
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "healthy"
    print(" [✓] 1. Backend health check: OK")

    r_spa = client.get("/")
    assert r_spa.status_code == 200 and "MediVault" in r_spa.text
    print(" [✓] 2. Frontend SPA index serving: OK")

    # 2. Patient Login & Source Separation
    r_pat = client.post("/api/v1/auth/login", json={
        "email": "ramesh.kumar@example.com",
        "password": "Patient@123456"
    })
    assert r_pat.status_code == 200
    pat_token = r_pat.json()["access_token"]
    pat_headers = {"Authorization": f"Bearer {pat_token}"}
    print(" [✓] 3. Patient authentication & JWT: OK")

    r_recs = client.get("/api/v1/records/patient/my-records", headers=pat_headers)
    assert r_recs.status_code == 200
    pat_data = r_recs.json()
    assert len(pat_data["hospital_records"]) >= 2
    assert len(pat_data["patient_records"]) >= 1
    # Check strict source separation
    for hr in pat_data["hospital_records"]:
        assert hr["source_type"] == "HOSPITAL"
    for pr in pat_data["patient_records"]:
        assert pr["source_type"] == "PATIENT"
    print(f" [✓] 4. Record Source Separation: {len(pat_data['hospital_records'])} Hospital Records, {len(pat_data['patient_records'])} Patient Personal Records strictly isolated: OK")

    # 3. Clinician Access Restriction (without grant or emergency)
    r_doc = client.post("/api/v1/auth/login", json={
        "email": "dr.sharma@apollohyderabad.org",
        "password": "Doctor@123456"
    })
    assert r_doc.status_code == 200
    doc_token = r_doc.json()["access_token"]
    doc_headers = {"Authorization": f"Bearer {doc_token}"}
    print(" [✓] 5. Clinician authentication & hospital affiliation: OK")

    r_denied = client.get("/api/v1/records/hospital/patient-records/MV-PAT-2026-104928", headers=doc_headers)
    assert r_denied.status_code == 403
    print(" [✓] 6. Access restriction enforced: Clinician denied access without patient consent or emergency override: OK")

    # 4. Emergency Break-Glass Workflow (Option B)
    r_emg = client.post("/api/v1/emergency/initiate", json={
        "patient_health_id": "MV-PAT-2026-104928",
        "reason": "Trauma ER admission: Unconscious patient brought with multiple lacerations and suspected intracranial hemorrhage. Immediate hospital history required."
    }, headers=doc_headers)
    assert r_emg.status_code == 200
    emg_session = r_emg.json()
    emg_token = emg_session["session_token"]
    assert emg_session["status"] == "ACTIVE"
    print(f" [✓] 7. Option B Break-Glass Emergency Access initiated (Session ID #{emg_session['id']}): OK")

    # Immediate view under emergency
    r_emg_view = client.get(
        f"/api/v1/records/hospital/patient-records/MV-PAT-2026-104928?emergency_token={emg_token}",
        headers=doc_headers
    )
    assert r_emg_view.status_code == 200
    emg_records = r_emg_view.json()["records"]
    assert len(emg_records) >= 2
    # Verify ONLY hospital records are exposed, NOT patient private uploads
    for er in emg_records:
        assert er["source_type"] == "HOSPITAL"
    print(f" [✓] 8. Emergency access unlocked {len(emg_records)} hospital records across participating hospitals (Patient private records remain protected): OK")

    # Emergency extension with reauthentication
    r_ext = client.post(f"/api/v1/emergency/extend/{emg_token}", json={
        "reauth_password": "Doctor@123456",
        "extension_reason": "Emergency surgery ongoing in operating theater"
    }, headers=doc_headers)
    assert r_ext.status_code == 200
    assert r_ext.json()["extension_count"] == 1
    print(" [✓] 9. Emergency session extension with reauthentication & justification: OK")

    # Close emergency session
    r_close = client.post(f"/api/v1/emergency/close/{emg_token}", headers=doc_headers)
    assert r_close.status_code == 200
    print(" [✓] 10. Emergency session formally closed: OK")

    # 5. Retrospective Review by System Administrator
    r_admin = client.post("/api/v1/auth/login", json={
        "email": "admin@medivault.gov",
        "password": "Admin@123456"
    })
    admin_token = r_admin.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    r_review = client.post(f"/api/v1/emergency/review/{emg_session['id']}", json={
        "review_status": "AUDITED_LEGITIMATE",
        "review_notes": "Reviewed ER trauma admission log. Medical emergency justification verified legitimate."
    }, headers=admin_headers)
    assert r_review.status_code == 200
    print(" [✓] 11. Administrator 24-hour retrospective review sign-off: OK")

    # Administrator restricted from downloading patient files
    r_admin_dl = client.get(f"/api/v1/records/download/1", headers=admin_headers)
    assert r_admin_dl.status_code == 403
    print(" [✓] 12. Administrator privacy restriction enforced (Admin cannot view medical records): OK")

    # 6. AI Summary, Drug Safety, and Bilingual Explanations
    r_ai_sum = client.get("/api/v1/ai/summary/MV-PAT-2026-104928", headers=pat_headers)
    assert r_ai_sum.status_code == 200
    ai_sum = r_ai_sum.json()
    assert "summary_text" in ai_sum
    assert "provenance" in str(ai_sum)
    print(" [✓] 13. AI Medical History Synthesis & Provenance Tracking: OK")

    r_safety = client.post("/api/v1/ai/safety-check", json={
        "patient_health_id": "MV-PAT-2026-104928",
        "candidate_medication": "Amoxicillin 500mg"
    }, headers=doc_headers)
    assert r_safety.status_code == 200
    assert r_safety.json()["status"] == "DANGER"
    print(" [✓] 14. Medication Safety Engine: Penicillin allergy cross-reaction detected with Amoxicillin: OK")

    r_tel = client.get("/api/v1/ai/explain/hypertension")
    assert r_tel.status_code == 200
    assert "రక్తపోటు" in r_tel.json()["telugu"]
    print(" [✓] 15. Medical Terminology Explainer (Telugu: రక్తపోటు & Simple English): OK")

    print("=" * 70)
    print("ALL 15 END-TO-END VERIFICATION CHECKS PASSED PERFECTLY!")
    print("=" * 70)

if __name__ == "__main__":
    run_e2e_verification()
