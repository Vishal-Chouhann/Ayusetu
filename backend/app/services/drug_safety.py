from typing import List, Dict, Any


class DrugSafetyService:
    """
    Medication safety and clinical decision support system.
    Evaluates:
    1. Allergy conflicts
    2. Duplicate therapies
    3. High-risk drug-drug interactions
    """

    ALLERGY_CROSS_REACTIONS = {
        "penicillin": ["amoxicillin", "ampicillin", "augmentin", "penicillin", "piperacillin", "oxacillin"],
        "sulfa": ["sulfamethoxazole", "bactrim", "septra", "sulfasalazine"],
        "aspirin": ["ibuprofen", "naproxen", "diclofenac", "ketorolac", "indomethacin", "aspirin"],
        "nsaid": ["ibuprofen", "naproxen", "diclofenac", "ketorolac", "meloxicam", "piroxicam", "celecoxib", "aspirin"],
        "contrast": ["iodinated contrast", "ct contrast", "omnipaque", "visipaque"],
    }

    KNOWN_DRUG_INTERACTIONS = [
        {
            "drug1": "warfarin",
            "drug2": ["aspirin", "ibuprofen", "naproxen", "diclofenac"],
            "severity": "CRITICAL",
            "warning": "Concurrent Warfarin and NSAID/Aspirin increases severe gastrointestinal and intracranial bleeding risk."
        },
        {
            "drug1": "metformin",
            "drug2": ["contrast", "iodinated contrast", "omnipaque"],
            "severity": "HIGH",
            "warning": "Metformin combined with iodinated radiocontrast media may lead to acute renal failure and lactic acidosis. Withhold 48h prior."
        },
        {
            "drug1": "lisinopril",
            "drug2": ["spironolactone", "potassium", "losartan", "ramipril"],
            "severity": "HIGH",
            "warning": "Dual renin-angiotensin blockade or potassium-sparing diuretics significantly increases risk of severe hyperkalemia."
        },
        {
            "drug1": "atorvastatin",
            "drug2": ["clarithromycin", "erythromycin", "itraconazole", "ketoconazole"],
            "severity": "MODERATE",
            "warning": "Strong CYP3A4 inhibitors elevate statin concentrations, increasing risk of rhabdomyolysis and myopathy."
        },
        {
            "drug1": "clopidogrel",
            "drug2": ["omeprazole"],
            "severity": "MODERATE",
            "warning": "Omeprazole inhibits CYP2C19, significantly reducing the antiplatelet efficacy of Clopidogrel. Consider pantoprazole instead."
        }
    ]

    def evaluate_safety(
        self,
        current_medications: List[str],
        allergies: List[str],
        candidate_medication: str = ""
    ) -> Dict[str, Any]:
        """
        Runs comprehensive medication safety checks.
        """
        alerts: List[Dict[str, Any]] = []
        all_meds = [m.lower().strip() for m in current_medications if m.strip()]
        if candidate_medication and candidate_medication.strip():
            all_meds.append(candidate_medication.lower().strip())

        # 1. Check Allergies
        clean_allergies = [a.lower().strip() for a in allergies if a.strip()]
        for med in all_meds:
            for allergy_kw, contra_drugs in self.ALLERGY_CROSS_REACTIONS.items():
                if any(allergy_kw in a for a in clean_allergies):
                    if any(contra in med for contra in contra_drugs):
                        alerts.append({
                            "type": "ALLERGY_CONFLICT",
                            "severity": "CRITICAL",
                            "drug": med.title(),
                            "trigger": f"Documented allergy to {allergy_kw.title()}",
                            "message": f"Patient has documented allergy to {allergy_kw.upper()}. Prescribing {med.title()} carries high hypersensitivity/anaphylaxis risk!"
                        })

        # 2. Check Duplicates
        seen_stems: Dict[str, str] = {}
        # Common drug classes stems
        classes = {
            "statin": ["atorvastatin", "rosuvastatin", "simvastatin", "pravastatin"],
            "ace_inhibitor": ["lisinopril", "ramipril", "enalapril", "captopril"],
            "arb": ["losartan", "telmisartan", "valsartan", "irbesartan"],
            "ppi": ["pantoprazole", "omeprazole", "rabeprazole", "esomeprazole"],
            "nsaid": ["ibuprofen", "naproxen", "diclofenac", "etoricoxib", "meloxicam"],
            "beta_blocker": ["metoprolol", "atenolol", "bisoprolol", "carvedilol", "nebivolol"],
            "paracetamol": ["paracetamol", "acetaminophen", "dolo", "crocin", "calpol"]
        }

        for med in all_meds:
            for class_name, drugs in classes.items():
                if any(d in med for d in drugs):
                    if class_name in seen_stems:
                        alerts.append({
                            "type": "DUPLICATE_THERAPY",
                            "severity": "WARNING",
                            "drug": med.title(),
                            "trigger": f"Duplicate therapeutic class: {class_name.upper().replace('_', ' ')}",
                            "message": f"Potential duplicate or overlapping prescription detected: '{med.title()}' and '{seen_stems[class_name].title()}' belong to the same therapeutic class."
                        })
                    else:
                        seen_stems[class_name] = med

        # 3. Check Drug Interactions
        for i, med1 in enumerate(all_meds):
            for med2 in all_meds[i+1:]:
                for rule in self.KNOWN_DRUG_INTERACTIONS:
                    r_d1 = rule["drug1"]
                    r_d2_list = rule["drug2"]
                    if (r_d1 in med1 and any(d in med2 for d in r_d2_list)) or \
                       (r_d1 in med2 and any(d in med1 for d in r_d2_list)):
                        alerts.append({
                            "type": "DRUG_INTERACTION",
                            "severity": rule["severity"],
                            "drug": f"{med1.title()} + {med2.title()}",
                            "trigger": "Known clinical drug interaction",
                            "message": rule["warning"]
                        })

        has_critical = any(a["severity"] == "CRITICAL" for a in alerts)
        return {
            "status": "DANGER" if has_critical else ("WARNING" if alerts else "SAFE"),
            "alerts_count": len(alerts),
            "alerts": alerts,
            "checked_medications": list(set(all_meds)),
            "disclaimer": "Clinical Decision Support Rule-Engine: Does not autonomously prescribe or diagnose. All treatment modifications require review by a licensed clinician."
        }


drug_safety_service = DrugSafetyService()
