import datetime
import os
from backend.app.core.database import SessionLocal, Base, engine
from backend.app.core.security import get_password_hash
from backend.app.models.user import User, UserRole, UserStatus
from backend.app.models.hospital import Hospital, Clinician, HospitalVerificationStatus
from backend.app.models.patient import Patient
from backend.app.models.medical_record import (
    MedicalRecord, RecordSourceType, RecordType,
    MedicalFact, FactCategory, FactProvenance
)
from backend.app.models.access_and_emergency import AccessGrant, GrantType, GrantStatus
from backend.app.models.audit_log import AuditLog, AuditEventType, AuditSeverity
from backend.app.services.storage import storage_service


def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    # If already seeded, skip
    if db.query(User).filter(User.email == "admin@medivault.gov").first():
        print("Database already contains seed data.")
        db.close()
        return

    print("Seeding MediVault platform synthetic data...")

    # 1. Platform Admin
    admin_user = User(
        email="admin@medivault.gov",
        hashed_password=get_password_hash("Admin@123456"),
        full_name="Platform Chief Administrator",
        phone_number="9000000001",
        role=UserRole.SYSTEM_ADMIN,
        status=UserStatus.ACTIVE
    )
    db.add(admin_user)
    db.flush()

    # 2. Verified Hospital 1: Apollo Health City
    apollo_admin = User(
        email="admin@apollohyderabad.org",
        hashed_password=get_password_hash("Apollo@123456"),
        full_name="Apollo Hospital Administrator",
        phone_number="04023607777",
        role=UserRole.HOSPITAL_ADMIN,
        status=UserStatus.ACTIVE
    )
    db.add(apollo_admin)
    db.flush()

    apollo_hospital = Hospital(
        name="Apollo Health City, Jubilee Hills",
        nin="NIN-HYD-500096",
        address="Road No 72, Opp. Bharatiya Vidya Bhavan, Film Nagar, Jubilee Hills",
        city="Hyderabad",
        state="Telangana",
        pincode="500096",
        official_email="admin@apollohyderabad.org",
        official_phone="04023607777",
        admin_user_id=apollo_admin.id,
        verification_status=HospitalVerificationStatus.VERIFIED,
        verified_at=datetime.datetime.utcnow(),
        verified_by_user_id=admin_user.id
    )
    db.add(apollo_hospital)
    db.flush()

    # Clinicians at Apollo
    doc_sharma_user = User(
        email="dr.sharma@apollohyderabad.org",
        hashed_password=get_password_hash("Doctor@123456"),
        full_name="Dr. Rajesh Sharma, MD",
        phone_number="9848011223",
        role=UserRole.CLINICIAN,
        status=UserStatus.ACTIVE
    )
    db.add(doc_sharma_user)
    db.flush()

    doc_sharma = Clinician(
        user_id=doc_sharma_user.id,
        hospital_id=apollo_hospital.id,
        license_number="TSMC-2012-4891",
        specialization="Emergency Medicine & Critical Care",
        department="Emergency Trauma Centre",
        is_active=1
    )
    db.add(doc_sharma)

    doc_reddy_user = User(
        email="dr.reddy@apollohyderabad.org",
        hashed_password=get_password_hash("Doctor@123456"),
        full_name="Dr. Sneha Reddy, MD",
        phone_number="9848011224",
        role=UserRole.CLINICIAN,
        status=UserStatus.ACTIVE
    )
    db.add(doc_reddy_user)
    db.flush()

    doc_reddy = Clinician(
        user_id=doc_reddy_user.id,
        hospital_id=apollo_hospital.id,
        license_number="TSMC-2016-7721",
        specialization="Cardiology",
        department="Cardiovascular Sciences",
        is_active=1
    )
    db.add(doc_reddy)
    db.flush()

    # 3. Verified Hospital 2: Yashoda Hospitals
    yashoda_admin = User(
        email="admin@yashodahospitals.com",
        hashed_password=get_password_hash("Yashoda@123456"),
        full_name="Yashoda Hospital Administrator",
        phone_number="04045674567",
        role=UserRole.HOSPITAL_ADMIN,
        status=UserStatus.ACTIVE
    )
    db.add(yashoda_admin)
    db.flush()

    yashoda_hospital = Hospital(
        name="Yashoda Hospitals, Secunderabad",
        nin="NIN-SEC-500003",
        address="Alexander Road, Karkhana, Secunderabad",
        city="Secunderabad",
        state="Telangana",
        pincode="500003",
        official_email="admin@yashodahospitals.com",
        official_phone="04045674567",
        admin_user_id=yashoda_admin.id,
        verification_status=HospitalVerificationStatus.VERIFIED,
        verified_at=datetime.datetime.utcnow(),
        verified_by_user_id=admin_user.id
    )
    db.add(yashoda_hospital)
    db.flush()

    doc_joshi_user = User(
        email="dr.joshi@yashoda.com",
        hashed_password=get_password_hash("Doctor@123456"),
        full_name="Dr. Vikram Joshi, MS",
        phone_number="9848055667",
        role=UserRole.CLINICIAN,
        status=UserStatus.ACTIVE
    )
    db.add(doc_joshi_user)
    db.flush()

    doc_joshi = Clinician(
        user_id=doc_joshi_user.id,
        hospital_id=yashoda_hospital.id,
        license_number="TSMC-2014-6310",
        specialization="General Surgery & Trauma",
        department="Trauma and Acute Care",
        is_active=1
    )
    db.add(doc_joshi)
    db.flush()

    # 4. Pending Hospital 3: Sunrise Care Hospital
    sunrise_admin = User(
        email="admin@sunrisecare.in",
        hashed_password=get_password_hash("Sunrise@123456"),
        full_name="Sunrise Care Medical Director",
        phone_number="04067890123",
        role=UserRole.HOSPITAL_ADMIN,
        status=UserStatus.PENDING_VERIFICATION
    )
    db.add(sunrise_admin)
    db.flush()

    sunrise_hospital = Hospital(
        name="Sunrise Community Care Hospital",
        nin="NIN-SUN-500072",
        address="Kukatpally Housing Board Colony, Hyderabad",
        city="Hyderabad",
        state="Telangana",
        pincode="500072",
        official_email="admin@sunrisecare.in",
        official_phone="04067890123",
        admin_user_id=sunrise_admin.id,
        verification_status=HospitalVerificationStatus.PENDING
    )
    db.add(sunrise_hospital)
    db.flush()

    # 5. Patient 1: Ramesh Kumar
    patient1_user = User(
        email="ramesh.kumar@example.com",
        hashed_password=get_password_hash("Patient@123456"),
        full_name="Ramesh Kumar",
        phone_number="9876543210",
        role=UserRole.PATIENT,
        status=UserStatus.ACTIVE
    )
    db.add(patient1_user)
    db.flush()

    patient1 = Patient(
        user_id=patient1_user.id,
        patient_health_id="MV-PAT-2026-104928",
        date_of_birth=datetime.date(1982, 5, 14),
        gender="MALE",
        blood_group="B+",
        emergency_contact_name="Sunita Kumar (Spouse)",
        emergency_contact_phone="9876543211",
        emergency_contact_relation="Spouse",
        known_allergies_summary="Allergic to Penicillin (Anaphylactic rash)",
        emergency_sharing_policy="HOSPITAL_ONLY",
        recovery_secret_hash=get_password_hash("hyderabad"),
        card_security_token="card_tok_998124819284719283719"
    )
    db.add(patient1)
    db.flush()

    # Create dummy files for records
    doc1_content = b"""APOLLO HEALTH CITY - CARDIOLOGY DISCHARGE SUMMARY
Patient: Ramesh Kumar | Health ID: MV-PAT-2026-104928 | DOB: 14/05/1982
Consultant: Dr. Sneha Reddy, MD, DM Cardiology
Date: 15/01/2026

DIAGNOSES:
1. Essential Hypertension - Stage 2
2. Dyslipidemia

VITALS & INVESTIGATIONS:
Blood Pressure: 142/90 mmHg
Heart Rate: 76 bpm
Total Cholesterol: 220 mg/dL
LDL: 140 mg/dL
ECG: Normal sinus rhythm, no ST changes.

ALLERGIES:
Documented Allergy: Severe hypersensitivity to Penicillin (Causes urticaria).

DISCHARGE MEDICATIONS:
1. Amlodipine 5mg OD PO in morning
2. Atorvastatin 20mg HS PO at bedtime

FOLLOW UP:
Review in 4 weeks with BP chart.
"""
    doc1_rel, doc1_hash, doc1_sz = storage_service.save_file(
        content=doc1_content,
        original_filename="Apollo_Cardiology_Summary_Jan2026.txt",
        patient_id=patient1.id
    )

    rec1 = MedicalRecord(
        patient_id=patient1.id,
        source_type=RecordSourceType.HOSPITAL,
        hospital_id=apollo_hospital.id,
        clinician_id=doc_reddy.id,
        record_type=RecordType.DISCHARGE_SUMMARY,
        title="Cardiology Consultation & Discharge Summary",
        description="Stage 2 Hypertension workup and lipid management prescription",
        record_date=datetime.date(2026, 1, 15),
        file_path=doc1_rel,
        file_name="Apollo_Cardiology_Summary_Jan2026.txt",
        file_size=doc1_sz,
        mime_type="text/plain",
        file_hash=doc1_hash,
        is_amendment=False
    )
    db.add(rec1)
    db.flush()

    # Hospital Record 2: Yashoda Hospitals - Diabetes & Lab report
    doc2_content = b"""YASHODA HOSPITALS - CLINICAL BIOCHEMISTRY REPORT
Patient: Ramesh Kumar | Health ID: MV-PAT-2026-104928 | Age: 43 / M
Ref Doctor: Dr. Vikram Joshi
Date: 10/02/2026

LABORATORY INVESTIGATION RESULTS:
Test Name                       Observed Value      Biological Reference
-------------------------------------------------------------------------
Fasting Blood Sugar (FBS)       138 mg/dL           70 - 100 mg/dL
HbA1c                           7.1 %               < 5.7 % Normal
Serum Creatinine                1.0 mg/dL           0.7 - 1.3 mg/dL
Blood Urea                      24 mg/dL            15 - 40 mg/dL
Hemoglobin                      14.2 g/dL           13.0 - 17.0 g/dL

CLINICAL IMPRESSION:
Type 2 Diabetes Mellitus - Moderate Glycemic Control.

RECOMMENDED THERAPY:
Metformin 500mg BD PO with meals.
"""
    doc2_rel, doc2_hash, doc2_sz = storage_service.save_file(
        content=doc2_content,
        original_filename="Yashoda_Biochemistry_HbA1c_Feb2026.txt",
        patient_id=patient1.id
    )

    rec2 = MedicalRecord(
        patient_id=patient1.id,
        source_type=RecordSourceType.HOSPITAL,
        hospital_id=yashoda_hospital.id,
        clinician_id=doc_joshi.id,
        record_type=RecordType.LAB_RESULT,
        title="Comprehensive Biochemistry & Glycemic Profile",
        description="HbA1c, Fasting Blood Sugar and Renal Function evaluation",
        record_date=datetime.date(2026, 2, 10),
        file_path=doc2_rel,
        file_name="Yashoda_Biochemistry_HbA1c_Feb2026.txt",
        file_size=doc2_sz,
        mime_type="text/plain",
        file_hash=doc2_hash,
        is_amendment=False
    )
    db.add(rec2)
    db.flush()

    # Patient Record 1 (PATIENT-UPLOADED): Private personal ultrasound
    doc3_content = b"""METROPOLIS HEALTH DIAGNOSTICS - ABDOMINAL ULTRASOUND
Patient: Ramesh Kumar (Self-Uploaded)
Date: 12/08/2024

FINDINGS:
Liver: Normal size and echotexture. Mild grade 1 fatty infiltration noted.
Gallbladder: Normal, no calculi seen.
Kidneys: Both kidneys normal in size, position and parenchymal thickness.
Spleen and Pancreas: Normal appearance.

IMPRESSION:
Mild Grade 1 Fatty Liver (Hepatic Steatosis).
"""
    doc3_rel, doc3_hash, doc3_sz = storage_service.save_file(
        content=doc3_content,
        original_filename="Metropolis_USG_Abdomen_2024.txt",
        patient_id=patient1.id
    )

    rec3 = MedicalRecord(
        patient_id=patient1.id,
        source_type=RecordSourceType.PATIENT,  # PATIENT UPLOADED
        hospital_id=None,
        clinician_id=None,
        record_type=RecordType.PERSONAL_DOCUMENT,
        title="Personal Ultrasound Abdomen Scan (2024)",
        description="Routine abdominal ultrasound conducted at independent diagnostic lab Metropolis",
        record_date=datetime.date(2024, 8, 12),
        file_path=doc3_rel,
        file_name="Metropolis_USG_Abdomen_2024.txt",
        file_size=doc3_sz,
        mime_type="text/plain",
        file_hash=doc3_hash,
        is_amendment=False
    )
    db.add(rec3)
    db.flush()

    # Medical Facts for Ramesh Kumar
    f1 = MedicalFact(
        patient_id=patient1.id,
        record_id=rec1.id,
        category=FactCategory.ALLERGY,
        name="Allergic to Penicillin",
        detail="Severe anaphylactic rash and urticaria reported",
        value="Positive",
        status="ACTIVE",
        provenance=FactProvenance.VERIFIED,
        verified_by_clinician_id=doc_reddy.id,
        verified_at=datetime.datetime.utcnow()
    )
    f2 = MedicalFact(
        patient_id=patient1.id,
        record_id=rec1.id,
        category=FactCategory.DIAGNOSIS,
        name="Essential Hypertension",
        detail="Stage 2 Hypertension documented by Dr. Sneha Reddy",
        value="Stage 2",
        status="ACTIVE",
        provenance=FactProvenance.VERIFIED,
        verified_by_clinician_id=doc_reddy.id,
        verified_at=datetime.datetime.utcnow()
    )
    f3 = MedicalFact(
        patient_id=patient1.id,
        record_id=rec2.id,
        category=FactCategory.DIAGNOSIS,
        name="Type 2 Diabetes Mellitus",
        detail="Moderate glycemic control with HbA1c 7.1%",
        value="HbA1c 7.1%",
        status="ACTIVE",
        provenance=FactProvenance.VERIFIED,
        verified_by_clinician_id=doc_joshi.id,
        verified_at=datetime.datetime.utcnow()
    )
    f4 = MedicalFact(
        patient_id=patient1.id,
        record_id=rec1.id,
        category=FactCategory.MEDICATION,
        name="Amlodipine 5mg",
        detail="Dosage: 5mg OD PO in morning for BP control",
        value="5mg",
        unit="mg",
        status="ACTIVE",
        provenance=FactProvenance.VERIFIED,
        verified_by_clinician_id=doc_reddy.id,
        verified_at=datetime.datetime.utcnow()
    )
    f5 = MedicalFact(
        patient_id=patient1.id,
        record_id=rec2.id,
        category=FactCategory.MEDICATION,
        name="Metformin 500mg",
        detail="Dosage: 500mg BD PO with meals for blood glucose control",
        value="500mg",
        unit="mg",
        status="ACTIVE",
        provenance=FactProvenance.VERIFIED,
        verified_by_clinician_id=doc_joshi.id,
        verified_at=datetime.datetime.utcnow()
    )
    f6 = MedicalFact(
        patient_id=patient1.id,
        record_id=rec2.id,
        category=FactCategory.TEST_RESULT,
        name="HbA1c",
        detail="Observed value: 7.1 %",
        value="7.1",
        unit="%",
        status="ACTIVE",
        provenance=FactProvenance.VERIFIED,
        verified_by_clinician_id=doc_joshi.id,
        verified_at=datetime.datetime.utcnow()
    )
    db.add_all([f1, f2, f3, f4, f5, f6])

    # Patient 2: Priya Sharma
    patient2_user = User(
        email="priya.sharma@example.com",
        hashed_password=get_password_hash("Patient@123456"),
        full_name="Priya Sharma",
        phone_number="9123456789",
        role=UserRole.PATIENT,
        status=UserStatus.ACTIVE
    )
    db.add(patient2_user)
    db.flush()

    patient2 = Patient(
        user_id=patient2_user.id,
        patient_health_id="MV-PAT-2026-883192",
        date_of_birth=datetime.date(1994, 11, 20),
        gender="FEMALE",
        blood_group="O+",
        emergency_contact_name="Arun Sharma (Father)",
        emergency_contact_phone="9123456780",
        emergency_contact_relation="Father",
        known_allergies_summary="No known drug allergies (NKDA)",
        emergency_sharing_policy="HOSPITAL_ONLY",
        recovery_secret_hash=get_password_hash("delhi"),
        card_security_token="card_tok_11223344556677889900"
    )
    db.add(patient2)

    # Initial Audit Log entries
    log1 = AuditLog(
        event_type=AuditEventType.LOGIN_SUCCESS,
        severity=AuditSeverity.INFO,
        user_id=admin_user.id,
        user_email=admin_user.email,
        user_role=admin_user.role,
        action_details="Platform initial bootstrap and system initialization complete.",
        success=True
    )
    db.add(log1)

    db.commit()
    db.close()
    print("Seed data successfully created!")


if __name__ == "__main__":
    seed_database()
