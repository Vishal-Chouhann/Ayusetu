from typing import Dict, Any, Optional


class MedicalTerminologyExplainer:
    """
    Provides patient-friendly explanations of complex medical terminology
    in simple English and Telugu (తెలుగు), preserving original report values
    and disclaiming medical advice.
    """

    TERMS_DATABASE = {
        "hypertension": {
            "term": "Hypertension (HTN)",
            "category": "Cardiovascular",
            "simple_english": "High blood pressure. It means the force of blood pushing against the walls of your blood vessels is persistently higher than normal.",
            "telugu": "రక్తపోటు (బీపీ). గుండె నుండి శరీర భాగాలకు రక్తాన్ని చేరవేసే రక్తనాళాలపై ఒత్తిడి సాధారణ స్థాయి కంటే ఎక్కువగా ఉండటాన్ని సూచిస్తుంది.",
            "lifestyle_notes": "Regular exercise, reducing sodium/salt intake, avoiding smoking, and stress management help control blood pressure."
        },
        "diabetes mellitus": {
            "term": "Type 2 Diabetes Mellitus (T2DM)",
            "category": "Endocrine / Metabolic",
            "simple_english": "High blood sugar condition. The body does not make enough insulin or cannot effectively use the insulin it produces.",
            "telugu": "మధుమేహం లేదా షుగర్ వ్యాధి. రక్తంలో చక్కెర పరిమాణం అధికంగా ఉండటం. శరీర కణాలు ఇన్సులిన్‌ను సరైన రీతిలో వినియోగించుకోలేనప్పుడు ఇది సంభవిస్తుంది.",
            "lifestyle_notes": "Balanced diet rich in fiber, consistent physical activity, and routine blood glucose monitoring are vital."
        },
        "dyslipidemia": {
            "term": "Dyslipidemia / Hyperlipidemia",
            "category": "Metabolic",
            "simple_english": "High cholesterol or unhealthy levels of fats (lipids) in the bloodstream, such as high LDL (bad cholesterol) or low HDL (good cholesterol).",
            "telugu": "రక్తంలో కొవ్వు లేదా కొలెస్ట్రాల్ అధికంగా ఉండటం. ఇది గుండె రక్తనాళాలలో పూడికలు ఏర్పడే అవకాశాన్ని పెంచుతుంది.",
            "lifestyle_notes": "Low saturated fat diet, active walking, and weight control help normalize lipid levels."
        },
        "hba1c": {
            "term": "HbA1c (Glycated Hemoglobin)",
            "category": "Laboratory Investigation",
            "simple_english": "A blood test showing average blood sugar control over the past 2 to 3 months. Normal is usually below 5.7%, prediabetes is 5.7-6.4%, and 6.5% or above indicates diabetes.",
            "telugu": "గత 3 నెలల సగటు చక్కెర స్థాయిని కొలిచే రక్త పరీక్ష (హెచ్‌బిఎ1సి). సాధారణంగా ఇది 5.7% కంటే తక్కువగా ఉండాలి.",
            "lifestyle_notes": "A crucial long-term marker for evaluating diabetes management efficacy."
        },
        "creatinine": {
            "term": "Serum Creatinine",
            "category": "Kidney Function Test",
            "simple_english": "A waste product produced by normal muscle breakdown that healthy kidneys filter out of the blood. Elevated levels suggest kidneys may need further medical evaluation.",
            "telugu": "కిడ్నీ పనితీరు పరీక్ష (సీరమ్ క్రియాటినిన్). కిడ్నీలు రక్తాన్ని ఎంత సమర్థవంతంగా శుభ్రపరుస్తున్నాయో తెలుసుకోవడానికి ఈ పరీక్ష ఉపకరిస్తుంది.",
            "lifestyle_notes": "Adequate hydration and avoiding unnecessary painkiller use help protect kidney health."
        },
        "cbc": {
            "term": "Complete Blood Count (CBC)",
            "category": "Hematology",
            "simple_english": "A routine blood test that evaluates red blood cells (oxygen carriers), white blood cells (infection fighters), and platelets (clotting cells).",
            "telugu": "సంపూర్ణ రక్త పరీక్ష (సిబిసి). ఎర్ర రక్త కణాలు, తెల్ల రక్త కణాలు మరియు ప్లేట్‌లెట్ల సంఖ్యను లెక్కించే సమగ్ర పరీక్ష.",
            "lifestyle_notes": "Helps screen for anemia, active infections, and general immune response."
        },
        "bronchial asthma": {
            "term": "Bronchial Asthma",
            "category": "Respiratory",
            "simple_english": "A condition in which your airways narrow, swell, and produce extra mucus, causing wheezing, shortness of breath, or coughing.",
            "telugu": "ఉబ్బసం లేదా ఆస్తమా. శ్వాసనాళాలు వాపుకు గురై ఇరుకుగా మారి శ్వాస తీసుకోవడం కష్టమయ్యే ఊపిరితిత్తుల సమస్య.",
            "lifestyle_notes": "Avoid dust, cold air, smoke triggers; always keep prescribed rescue inhaler accessible."
        },
        "metformin": {
            "term": "Metformin",
            "category": "Medication (Biguanide)",
            "simple_english": "A first-line medication that helps lower high blood sugar levels in people with type 2 diabetes by reducing sugar produced by the liver.",
            "telugu": "టైప్ 2 మధుమేహం నియంత్రణకు విస్తృతంగా ఉపయోగించే ఔషధం. ఇది కాలేయం ఉత్పత్తి చేసే చక్కెరను తగ్గించి ఇన్సులిన్ పనితీరును మెరుగుపరుస్తుంది.",
            "lifestyle_notes": "Best taken with or immediately after meals to reduce stomach discomfort."
        },
        "amlodipine": {
            "term": "Amlodipine",
            "category": "Medication (Calcium Channel Blocker)",
            "simple_english": "A blood pressure medicine that relaxes and widens blood vessels so blood flows more easily and the heart doesn't have to work as hard.",
            "telugu": "రక్తపోటును తగ్గించే మందు. ఇది రక్తనాళాలను విశ్రాంతి పరిచి రక్తం సాఫీగా ప్రవహించేలా చేసి గుండెపై భారాన్ని తగ్గిస్తుంది.",
            "lifestyle_notes": "Take consistently at the same time each day as prescribed."
        },
        "atorvastatin": {
            "term": "Atorvastatin",
            "category": "Medication (Statin)",
            "simple_english": "A medication that lowers 'bad' cholesterol (LDL) and triglycerides in your blood, reducing the risk of heart attacks and stroke.",
            "telugu": "కొలెస్ట్రాల్ నియంత్రణ మందు. ఇది చెడు కొవ్వును తగ్గించి గుండెపోటు మరియు పక్షవాతం ప్రమాదాన్ని నివారిస్తుంది.",
            "lifestyle_notes": "Usually taken once daily at bedtime, alongside a heart-healthy diet."
        }
    }

    def explain_term(self, term: str) -> Optional[Dict[str, Any]]:
        term_clean = term.lower().strip()
        for key, val in self.TERMS_DATABASE.items():
            if key in term_clean or term_clean in key:
                return {
                    **val,
                    "disclaimer": "This explanation is for educational purposes only and does not substitute professional medical diagnosis, advice, or treatment."
                }
        return None

    def get_all_explanations(self) -> Dict[str, Any]:
        return {
            "disclaimer": "Educational terminology dictionary for patients. Always consult your treating doctor.",
            "terms": list(self.TERMS_DATABASE.values())
        }


explainer_service = MedicalTerminologyExplainer()
