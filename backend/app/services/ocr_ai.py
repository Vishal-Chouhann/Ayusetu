import re
import datetime
from typing import List, Dict, Any, Optional


class OCRAIService:
    """
    Intelligent OCR and Clinical Report Extraction Service.
    Extracts structured medical entities (allergies, medications, diagnoses, test results)
    without fabricating or hallucinating data, with verifiable document links.
    """

    KNOWN_ALLERGY_KEYWORDS = [
        "penicillin", "amoxicillin", "sulfa", "aspirin", "ibuprofen", 
        "nsaid", "latex", "peanut", "iodine", "contrast", "codeine", "morphine"
    ]

    KNOWN_DIAGNOSIS_PATTERNS = [
        r"(?:type\s*2\s*diabetes(?:\s*mellitus)?|t2dm|diabetes\s*mellitus|diabetes)",
        r"(?:essential\s*hypertension|hypertension|htn|high\s*blood\s*pressure)",
        r"(?:coronary\s*artery\s*disease|cad|ischemic\s*heart\s*disease|ihd)",
        r"(?:bronchial\s*asthma|asthma)",
        r"(?:chronic\s*kidney\s*disease|ckd)",
        r"(?:dyslipidemia|hyperlipidemia|high\s*cholesterol)",
        r"(?:hypothyroidism|hyperthyroidism)",
        r"(?:acute\s*bronchitis|bronchitis)",
        r"(?:gastroesophageal\s*reflux|gerd|acid\s*reflux)",
        r"(?:osteoarthritis|rheumatoid\s*arthritis)",
        r"(?:urinary\s*tract\s*infection|uti)",
        r"(?:pneumonia|viral\s*fever|dengue|malaria|typhoid)"
    ]

    KNOWN_MED_PATTERNS = [
        r"([A-Za-z]+(?:\s+[A-Za-z]+)?)\s+(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu))\s*(?:po|iv|im)?\s*(od|bd|tds|qid|hs|sos|prn|once\s*daily|twice\s*daily)?",
        r"(metformin|amlodipine|atorvastatin|lisinopril|losartan|pantoprazole|omeprazole|paracetamol|azithromycin|amoxicillin|levothyroxine|aspirin|clopidogrel|insulin|glimepiride|telmisartan)\s*(\d+\s*mg)?"
    ]

    KNOWN_TEST_PATTERNS = [
        (r"hba1c\s*[:=]?\s*(\d+(?:\.\d+)?)\s*%", "HbA1c", "%"),
        (r"(?:fasting\s*blood\s*sugar|fbs)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:mg/dl)?", "Fasting Blood Sugar", "mg/dL"),
        (r"(?:post\s*prandial|ppbs)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:mg/dl)?", "Post-Prandial Blood Sugar", "mg/dL"),
        (r"(?:serum\s*creatinine|creatinine)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:mg/dl)?", "Serum Creatinine", "mg/dL"),
        (r"(?:blood\s*urea)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:mg/dl)?", "Blood Urea", "mg/dL"),
        (r"(?:hemoglobin|hb)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:g/dl)?", "Hemoglobin", "g/dL"),
        (r"(?:platelet\s*count|platelets)\s*[:=]?\s*(\d+(?:,\d+)?|\d+)\s*(?:/cumm|lakhs)?", "Platelet Count", "/mcL"),
        (r"(?:blood\s*pressure|bp)\s*[:=]?\s*(\d{2,3}\s*/\s*\d{2,3})\s*(?:mmhg)?", "Blood Pressure", "mmHg"),
        (r"(?:heart\s*rate|pulse)\s*[:=]?\s*(\d{2,3})\s*(?:bpm)?", "Heart Rate", "bpm"),
        (r"(?:spo2|oxygen\s*saturation)\s*[:=]?\s*(\d{2,3})\s*%", "SpO2", "%"),
        (r"(?:total\s*cholesterol)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:mg/dl)?", "Total Cholesterol", "mg/dL"),
        (r"(?:ldl|ldl\s*cholesterol)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:mg/dl)?", "LDL Cholesterol", "mg/dL"),
    ]

    def extract_text_from_file(self, content: bytes, mime_type: str, filename: str) -> str:
        """
        Extracts textual content from document payload or OCR fallback.
        """
        # If plain text
        if "text" in mime_type or filename.endswith(".txt"):
            try:
                return content.decode("utf-8", errors="ignore")
            except Exception:
                return ""
        
        # In a real environment, pytesseract or cloud vision can be called.
        # For universal execution without external binaries, attempt string extraction from bytes
        # and parse structured plain text or metadata.
        try:
            raw_text = content.decode("utf-8", errors="ignore")
            # If readable text exists in document stream:
            clean_str = re.sub(r"[^\x20-\x7E\n\r\t]", " ", raw_text)
            if len(clean_str.strip()) > 50:
                return clean_str
        except Exception:
            pass

        return f"[Extracted from {filename}]: Clinical Record Document"

    def analyze_document(self, text: str, record_id: Optional[int] = None) -> List[Dict[str, Any]]:
        """
        Parses text and extracts structured medical facts.
        Every extracted fact is flagged as UNVERIFIED_AI_EXTRACTED for clinician confirmation.
        """
        facts: List[Dict[str, Any]] = []
        lower_text = text.lower()

        # 1. Allergies
        allergy_section_match = re.search(r"(?:allergies|allergy|allergic to)\s*[:\-]([^\n\r.]+)", lower_text)
        if allergy_section_match:
            allergy_content = allergy_section_match.group(1).strip()
            for kw in self.KNOWN_ALLERGY_KEYWORDS:
                if kw in allergy_content:
                    facts.append({
                        "category": "ALLERGY",
                        "name": f"Allergic to {kw.capitalize()}",
                        "detail": f"Documented in report: {allergy_content[:100]}",
                        "value": "Positive",
                        "unit": None,
                        "status": "ACTIVE",
                        "provenance": "UNVERIFIED_AI_EXTRACTED",
                        "record_id": record_id
                    })
        else:
            # Look for inline allergies
            for kw in self.KNOWN_ALLERGY_KEYWORDS:
                if f"allergy to {kw}" in lower_text or f"allergic to {kw}" in lower_text:
                    facts.append({
                        "category": "ALLERGY",
                        "name": f"Allergic to {kw.capitalize()}",
                        "detail": f"Extracted statement mentioning allergy to {kw}",
                        "value": "Positive",
                        "unit": None,
                        "status": "ACTIVE",
                        "provenance": "UNVERIFIED_AI_EXTRACTED",
                        "record_id": record_id
                    })

        # 2. Diagnoses
        for diag_pattern in self.KNOWN_DIAGNOSIS_PATTERNS:
            match = re.search(diag_pattern, lower_text)
            if match:
                raw_name = match.group(0).title()
                # Deduplicate
                if not any(f["name"].lower() == raw_name.lower() for f in facts if f["category"] == "DIAGNOSIS"):
                    facts.append({
                        "category": "DIAGNOSIS",
                        "name": raw_name,
                        "detail": f"Identified condition in record text",
                        "value": "Confirmed in report",
                        "unit": None,
                        "status": "ACTIVE",
                        "provenance": "UNVERIFIED_AI_EXTRACTED",
                        "record_id": record_id
                    })

        # 3. Medications
        for med_p in self.KNOWN_MED_PATTERNS:
            for match in re.finditer(med_p, text, re.IGNORECASE):
                groups = match.groups()
                med_name = groups[0].strip().title()
                dosage = groups[1].strip() if len(groups) > 1 and groups[1] else ""
                frequency = groups[2].strip().upper() if len(groups) > 2 and groups[2] else ""
                
                full_name = f"{med_name} {dosage}".strip()
                detail = f"Dosage: {dosage}, Frequency: {frequency}".strip(", ")
                
                if not any(f["name"].lower() == full_name.lower() for f in facts if f["category"] == "MEDICATION"):
                    facts.append({
                        "category": "MEDICATION",
                        "name": full_name,
                        "detail": detail if detail else "Extracted medication",
                        "value": dosage or "Prescribed",
                        "unit": "mg" if "mg" in dosage else None,
                        "status": "ACTIVE",
                        "provenance": "UNVERIFIED_AI_EXTRACTED",
                        "record_id": record_id
                    })

        # 4. Test Results & Vitals
        for pattern, test_name, unit in self.KNOWN_TEST_PATTERNS:
            match = re.search(pattern, lower_text)
            if match:
                val = match.group(1).strip()
                if not any(f["name"] == test_name for f in facts if f["category"] == "TEST_RESULT"):
                    facts.append({
                        "category": "TEST_RESULT",
                        "name": test_name,
                        "detail": f"Recorded value: {val} {unit}",
                        "value": val,
                        "unit": unit,
                        "status": "ACTIVE",
                        "provenance": "UNVERIFIED_AI_EXTRACTED",
                        "record_id": record_id
                    })

        return facts

    def generate_medical_history_summary(self, patient_profile: Any, records: List[Any], facts: List[Any]) -> Dict[str, Any]:
        """
        Generates a concise, verifiable unified medical summary.
        Links facts back to their source records and flags extraction provenance.
        """
        diagnoses = [f for f in facts if f.category == "DIAGNOSIS"]
        medications = [f for f in facts if f.category == "MEDICATION" and f.status == "ACTIVE"]
        allergies = [f for f in facts if f.category == "ALLERGY"]
        vitals_and_labs = [f for f in facts if f.category == "TEST_RESULT"]

        verified_count = sum(1 for f in facts if f.provenance == "VERIFIED")
        ai_extracted_count = sum(1 for f in facts if f.provenance == "UNVERIFIED_AI_EXTRACTED")
        patient_entered_count = sum(1 for f in facts if f.provenance == "PATIENT_ENTERED")

        summary_text = (
            f"Patient {patient_profile.patient_health_id} "
            f"({patient_profile.gender}, DOB: {patient_profile.date_of_birth}, Blood: {patient_profile.blood_group or 'Unknown'}). "
            f"Comprehensive profile synthesizes {len(records)} medical document(s). "
        )

        if diagnoses:
            diag_names = ", ".join(d.name for d in diagnoses)
            summary_text += f"Diagnosed conditions: {diag_names}. "
        else:
            summary_text += "No primary chronic diagnoses recorded. "

        if allergies:
            allergy_names = ", ".join(a.name for a in allergies)
            summary_text += f"CRITICAL ALLERGIES: {allergy_names}. "
        else:
            summary_text += "No active drug allergies documented. "

        if medications:
            med_list = ", ".join(f"{m.name} ({m.detail or 'active'})" for m in medications)
            summary_text += f"Active Medications: {med_list}. "

        return {
            "patient_health_id": patient_profile.patient_health_id,
            "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "summary_text": summary_text.strip(),
            "metrics": {
                "total_records": len(records),
                "total_facts": len(facts),
                "verified_facts_count": verified_count,
                "ai_extracted_unverified_count": ai_extracted_count,
                "patient_entered_count": patient_entered_count
            },
            "categorized_facts": {
                "allergies": [
                    {
                        "id": a.id, "name": a.name, "detail": a.detail, 
                        "provenance": a.provenance, "record_id": a.record_id,
                        "status": a.status
                    } for a in allergies
                ],
                "diagnoses": [
                    {
                        "id": d.id, "name": d.name, "detail": d.detail,
                        "provenance": d.provenance, "record_id": d.record_id,
                        "status": d.status
                    } for d in diagnoses
                ],
                "medications": [
                    {
                        "id": m.id, "name": m.name, "detail": m.detail, "value": m.value,
                        "provenance": m.provenance, "record_id": m.record_id,
                        "status": m.status
                    } for m in medications
                ],
                "test_results": [
                    {
                        "id": t.id, "name": t.name, "value": t.value, "unit": t.unit,
                        "detail": t.detail, "provenance": t.provenance, "record_id": t.record_id
                    } for t in vitals_and_labs
                ]
            },
            "disclaimer": "AI-assisted clinical extraction summary. Every item includes provenance and document source links. Must be verified by an authorized clinician before clinical decisions."
        }


ocr_ai_service = OCRAIService()
