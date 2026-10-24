import React, { useState, useEffect } from 'react';
import { 
  Building2, Stethoscope, Search, AlertTriangle, Shield, CheckCircle2, 
  Clock, Plus, FileText, Sparkles, AlertCircle, Eye, Download, Edit3, 
  Lock, RefreshCw, KeyRound, Check, X, ShieldAlert, Zap
} from 'lucide-react';
import { api } from '../services/api';
import { MedicalRecord, User, Clinician } from '../types';

interface HospitalDashboardProps {
  user: User;
  onOpenExplainer: (term?: string) => void;
}

export const HospitalDashboard: React.FC<HospitalDashboardProps> = ({ user, onOpenExplainer }) => {
  const [activeTab, setActiveTab] = useState<'PATIENT_LOOKUP' | 'AI_CLINICAL_DECISION' | 'CLINICIAN_STAFF'>('PATIENT_LOOKUP');
  
  // Search state
  const [patientHealthId, setPatientHealthId] = useState('MV-PAT-2026-104928'); // Pre-fill demo patient
  const [searchedPatient, setSearchedPatient] = useState<any>(null);
  const [patientRecords, setPatientRecords] = useState<MedicalRecord[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  // Emergency session state
  const [emergencyToken, setEmergencyToken] = useState<string | null>(null);
  const [emergencySession, setEmergencySession] = useState<any>(null);
  const [emergencyTimer, setEmergencyTimer] = useState<number>(30 * 60); // 30 mins in seconds
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [emergencyReason, setEmergencyReason] = useState('');
  const [submittingEmergency, setSubmittingEmergency] = useState(false);

  // Extension modal state
  const [showExtendModal, setShowExtendModal] = useState(false);
  const [reauthPassword, setReauthPassword] = useState('');
  const [extendReason, setExtendReason] = useState('');
  const [extending, setExtending] = useState(false);

  // Upload record state (Doctor uploads hospital record for patient)
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadType, setUploadType] = useState('DISCHARGE_SUMMARY');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadDate, setUploadDate] = useState(new Date().toISOString().split('T')[0]);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Amendment state
  const [showAmendModal, setShowAmendModal] = useState(false);
  const [amendingRecord, setAmendingRecord] = useState<MedicalRecord | null>(null);
  const [amendTitle, setAmendTitle] = useState('');
  const [amendReason, setAmendReason] = useState('');
  const [amendDesc, setAmendDesc] = useState('');
  const [amending, setAmending] = useState(false);

  // AI Decision Support state
  const [aiSummary, setAiSummary] = useState<any>(null);
  const [candidateMedication, setCandidateMedication] = useState('Amoxicillin 500mg');
  const [safetyReport, setSafetyReport] = useState<any>(null);
  const [checkingSafety, setCheckingSafety] = useState(false);

  // Clinician Staff Management (for Hospital Admin)
  const [clinicians, setClinicians] = useState<Clinician[]>([]);
  const [showAddClinicianModal, setShowAddClinicianModal] = useState(false);
  const [newDocData, setNewDocData] = useState({
    full_name: '',
    email: '',
    password: '',
    phone_number: '',
    license_number: '',
    specialization: 'Emergency Medicine',
    department: 'Critical Care',
  });

  // Document Viewer
  const [viewingRecord, setViewingRecord] = useState<MedicalRecord | null>(null);
  const [documentContent, setDocumentContent] = useState<string | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);

  // Countdown timer for emergency session
  useEffect(() => {
    let interval: any = null;
    if (emergencySession && emergencySession.status === 'ACTIVE' && emergencyTimer > 0) {
      interval = setInterval(() => {
        setEmergencyTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [emergencySession, emergencyTimer]);

  useEffect(() => {
    if (user.role === 'HOSPITAL_ADMIN') {
      loadClinicians();
    }
    if (patientHealthId) {
      handlePatientSearch();
    }
  }, []);

  const loadClinicians = async () => {
    try {
      const staff = await api.getClinicians();
      setClinicians(staff);
    } catch (err) {
      console.error(err);
    }
  };

  const handlePatientSearch = async () => {
    if (!patientHealthId.trim()) return;
    setSearching(true);
    setSearchError(null);
    setSearchedPatient(null);
    setPatientRecords([]);
    setAiSummary(null);

    try {
      // 1. Demographic lookup
      const pat = await api.searchPatient(patientHealthId.trim());
      setSearchedPatient(pat);

      // 2. Try fetching records with or without emergency token
      try {
        const recs = await api.getHospitalPatientRecords(patientHealthId.trim(), emergencyToken || undefined);
        setPatientRecords(recs.records || []);
        loadAISummary(patientHealthId.trim(), emergencyToken || undefined);
      } catch (recErr: any) {
        // Access denied if not authorized and not in emergency
        setSearchError(recErr.message);
      }
    } catch (err: any) {
      setSearchError(err.message || 'Patient lookup failed');
    } finally {
      setSearching(false);
    }
  };

  const loadAISummary = async (phid: string, token?: string) => {
    try {
      const summary = await api.getAISummary(phid, token);
      setAiSummary(summary);
    } catch (err) {
      console.error(err);
    }
  };

  const handleInitiateEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emergencyReason.trim()) return;

    setSubmittingEmergency(true);
    try {
      const session = await api.initiateEmergency({
        patient_health_id: patientHealthId.trim(),
        reason: emergencyReason.trim(),
      });
      setEmergencySession(session);
      setEmergencyToken(session.session_token);
      setEmergencyTimer(30 * 60); // 30 minutes
      setShowEmergencyModal(false);
      setSearchError(null);

      // Refresh records immediately under break-glass authorization
      const recs = await api.getHospitalPatientRecords(patientHealthId.trim(), session.session_token);
      setPatientRecords(recs.records || []);
      loadAISummary(patientHealthId.trim(), session.session_token);
    } catch (err: any) {
      alert(err.message || 'Emergency access failed');
    } finally {
      setSubmittingEmergency(false);
    }
  };

  const handleExtendEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emergencyToken) return;

    setExtending(true);
    try {
      const updated = await api.extendEmergency(emergencyToken, {
        reauth_password: reauthPassword,
        extension_reason: extendReason,
      });
      setEmergencySession(updated);
      setEmergencyTimer((prev) => prev + 30 * 60); // add 30 min
      setShowExtendModal(false);
      setReauthPassword('');
      setExtendReason('');
      alert('Emergency session successfully extended by 30 minutes.');
    } catch (err: any) {
      alert(err.message || 'Extension failed');
    } finally {
      setExtending(false);
    }
  };

  const handleCloseEmergency = async () => {
    if (!emergencyToken) return;
    if (!confirm('Are you sure you want to close this emergency break-glass session? Records will lock.')) return;

    try {
      await api.closeEmergency(emergencyToken);
      setEmergencyToken(null);
      setEmergencySession(null);
      setPatientRecords([]);
      setSearchError('Emergency session closed. Authorization required for further access.');
    } catch (err: any) {
      alert(err.message || 'Closure failed');
    }
  };

  const handleUploadHospitalRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('patient_health_id', patientHealthId.trim());
      formData.append('title', uploadTitle);
      formData.append('record_type', uploadType);
      formData.append('description', uploadDesc);
      formData.append('record_date', uploadDate);
      formData.append('file', uploadFile);

      await api.clinicianUploadRecord(formData);
      setShowUploadModal(false);
      setUploadTitle('');
      setUploadDesc('');
      setUploadFile(null);
      alert('Hospital record uploaded and AI extractions processed.');
      handlePatientSearch();
    } catch (err: any) {
      alert(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleRecordAmendment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amendingRecord) return;

    setAmending(true);
    try {
      await api.amendRecord({
        original_record_id: amendingRecord.id,
        title: amendTitle,
        amendment_reason: amendReason,
        description: amendDesc,
      });
      setShowAmendModal(false);
      setAmendingRecord(null);
      setAmendTitle('');
      setAmendReason('');
      setAmendDesc('');
      alert('Attributable amendment recorded. Original record preserved unchanged.');
      handlePatientSearch();
    } catch (err: any) {
      alert(err.message || 'Amendment failed');
    } finally {
      setAmending(false);
    }
  };

  const handleCheckDrugSafety = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientHealthId) return;

    setCheckingSafety(true);
    try {
      const report = await api.checkSafety(patientHealthId.trim(), candidateMedication);
      setSafetyReport(report);
    } catch (err: any) {
      alert(err.message || 'Safety check failed');
    } finally {
      setCheckingSafety(false);
    }
  };

  const handleVerifyFact = async (factId: number) => {
    try {
      await api.verifyFact(factId, { status: 'ACTIVE' });
      alert('Clinical fact verified and attributed to your clinician ID.');
      loadAISummary(patientHealthId.trim(), emergencyToken || undefined);
    } catch (err: any) {
      alert(err.message || 'Verification failed');
    }
  };

  const handleAddClinician = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createClinician(newDocData);
      setShowAddClinicianModal(false);
      setNewDocData({
        full_name: '',
        email: '',
        password: '',
        phone_number: '',
        license_number: '',
        specialization: 'Emergency Medicine',
        department: 'Critical Care',
      });
      loadClinicians();
      alert('Clinician successfully onboarded to hospital staff.');
    } catch (err: any) {
      alert(err.message || 'Clinician onboarding failed');
    }
  };

  const handleToggleClinician = async (id: number) => {
    try {
      await api.toggleClinicianStatus(id);
      loadClinicians();
    } catch (err: any) {
      alert(err.message || 'Toggle failed');
    }
  };

  const handleOpenDocViewer = async (rec: MedicalRecord) => {
    setViewingRecord(rec);
    setLoadingDoc(true);
    try {
      const url = api.getDownloadUrl(rec.id, emergencyToken || undefined);
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${localStorage.getItem('medivault_token')}` },
      });
      const text = await res.text();
      setDocumentContent(text);
    } catch {
      setDocumentContent('Unable to preview document text directly.');
    } finally {
      setLoadingDoc(false);
    }
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-8 pb-20">
      {/* Hospital Facility Header */}
      <div className="bg-gradient-to-r from-slate-900 via-brand-950 to-teal-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold uppercase tracking-wider flex items-center space-x-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              <span>Verified Health Facility</span>
            </span>
            <span className="text-xs font-mono text-slate-300">
              NIN: {user.profile?.nin || 'NIN-HYD-500096'}
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            {user.profile?.hospital_name || 'Apollo Health City, Jubilee Hills'}
          </h2>

          <div className="flex items-center space-x-3 text-xs text-slate-300">
            <span className="flex items-center space-x-1">
              <Stethoscope className="w-3.5 h-3.5 text-teal-400" />
              <span>Clinician: <strong>{user.full_name}</strong></span>
            </span>
            {user.profile?.license_number && (
              <>
                <span>•</span>
                <span>License: <strong className="font-mono text-teal-300">{user.profile.license_number}</strong></span>
              </>
            )}
          </div>
        </div>

        {/* Live Break-Glass Emergency Session Banner if Active */}
        {emergencySession && emergencySession.status === 'ACTIVE' && (
          <div className="p-4 rounded-2xl bg-amber-500/20 border border-amber-400/50 backdrop-blur-md text-amber-200 flex flex-col items-end space-y-2">
            <div className="flex items-center space-x-2 text-xs font-bold text-amber-300 animate-pulse">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>ACTIVE BREAK-GLASS EMERGENCY SESSION</span>
            </div>
            <div className="text-2xl font-black font-mono tracking-wider text-white">
              {formatTimer(emergencyTimer)}
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => setShowExtendModal(true)}
                className="px-3 py-1 bg-amber-500 text-slate-900 rounded-lg text-xs font-bold hover:bg-amber-400"
              >
                Extend (+30m)
              </button>
              <button
                onClick={handleCloseEmergency}
                className="px-3 py-1 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-700"
              >
                Close Session
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 space-x-2 overflow-x-auto pb-1 text-sm font-bold">
        <button
          onClick={() => setActiveTab('PATIENT_LOOKUP')}
          className={`py-3 px-4 rounded-xl transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'PATIENT_LOOKUP'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Search className="w-4 h-4" />
          <span>Patient Lookup & Records</span>
        </button>

        <button
          onClick={() => setActiveTab('AI_CLINICAL_DECISION')}
          className={`py-3 px-4 rounded-xl transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'AI_CLINICAL_DECISION'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>AI Decision Support & Safety</span>
        </button>

        {user.role === 'HOSPITAL_ADMIN' && (
          <button
            onClick={() => setActiveTab('CLINICIAN_STAFF')}
            className={`py-3 px-4 rounded-xl transition-all flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'CLINICIAN_STAFF'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Stethoscope className="w-4 h-4" />
            <span>Clinician Staff ({clinicians.length})</span>
          </button>
        )}
      </div>

      {/* Tab 1: Patient Lookup & Unified History */}
      {activeTab === 'PATIENT_LOOKUP' && (
        <div className="space-y-6">
          {/* Patient Search Bar */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center gap-4">
            <div className="relative flex-1 w-full">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search Patient Health ID (e.g. MV-PAT-2026-104928)..."
                value={patientHealthId}
                onChange={(e) => setPatientHealthId(e.target.value)}
                className="w-full pl-12 pr-4 py-3 rounded-2xl border border-slate-300 font-mono text-sm focus:ring-2 focus:ring-brand-500 shadow-sm"
              />
            </div>
            <button
              onClick={handlePatientSearch}
              disabled={searching}
              className="w-full sm:w-auto px-6 py-3 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-2xl shadow-sm transition-all flex items-center justify-center space-x-2"
            >
              {searching ? <span>Searching...</span> : <span>Verify & Access Patient</span>}
            </button>
          </div>

          {/* Demographic verification bar */}
          {searchedPatient && (
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center space-x-4">
                <span className="font-bold text-slate-900 text-sm">{searchedPatient.full_name}</span>
                <span className="text-slate-400">•</span>
                <span className="font-mono text-slate-600">{searchedPatient.patient_health_id}</span>
                <span className="text-slate-400">•</span>
                <span>DOB: {searchedPatient.date_of_birth}</span>
                <span className="text-slate-400">•</span>
                <span className="font-bold text-brand-700">Blood: {searchedPatient.blood_group}</span>
              </div>
              <div className="text-slate-500">
                Emergency Contact: <strong>{searchedPatient.emergency_contact_name} ({searchedPatient.emergency_contact_phone})</strong>
              </div>
            </div>
          )}

          {/* Access Denied / Break-Glass Emergency Prompt */}
          {searchError && !emergencySession && (
            <div className="bg-amber-50 border border-amber-200 rounded-3xl p-6 sm:p-8 space-y-4">
              <div className="flex items-start space-x-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-base text-amber-950">Normal Consultation Access Restricted</h3>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    The patient has not issued an active consultation sharing grant to this hospital facility.
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-amber-200/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="text-xs text-amber-900">
                  Is this an acute, life-threatening emergency (e.g. unconscious trauma patient)?
                </div>
                <button
                  onClick={() => setShowEmergencyModal(true)}
                  className="px-5 py-2.5 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700 text-white rounded-xl text-xs font-bold shadow-md shadow-amber-600/20 flex items-center space-x-2"
                >
                  <AlertTriangle className="w-4 h-4 text-white" />
                  <span>Initiate Option B: Break-Glass Emergency Access</span>
                </button>
              </div>
            </div>
          )}

          {/* Patient Records Display when authorized */}
          {patientRecords.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    Unified Medical Timeline Across Participating Hospitals ({patientRecords.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Chronological history synthesized across Apollo, Yashoda, and partner health centers.
                  </p>
                </div>

                <div className="flex space-x-2">
                  <button
                    onClick={() => setShowUploadModal(true)}
                    className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center space-x-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Upload New Hospital Record</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {patientRecords.map((r) => (
                  <div key={r.id} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow transition-shadow flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                          {r.record_type.replace('_', ' ')}
                        </span>
                        <span className="text-xs text-slate-400">{r.record_date}</span>
                      </div>

                      <h4 className="text-base font-bold text-slate-900">{r.title}</h4>
                      {r.description && <p className="text-xs text-slate-600 line-clamp-2">{r.description}</p>}

                      <div className="pt-2 text-xs text-slate-600 space-y-1">
                        <div className="flex items-center space-x-1.5 font-semibold text-slate-800">
                          <Building2 className="w-3.5 h-3.5 text-brand-600" />
                          <span>{r.hospital_name || 'Hospital Facility'}</span>
                        </div>
                        {r.clinician_name && (
                          <div className="flex items-center space-x-1.5 text-slate-500">
                            <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                            <span>Dr. {r.clinician_name}</span>
                          </div>
                        )}
                      </div>

                      {r.is_amendment && (
                        <div className="mt-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                          <span className="font-bold">Attributable Amendment: </span>
                          <span>{r.amendment_reason}</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                      <button
                        onClick={() => {
                          setAmendingRecord(r);
                          setAmendTitle(`Correction to ${r.title}`);
                          setShowAmendModal(true);
                        }}
                        className="text-xs font-bold text-slate-600 hover:text-brand-600 flex items-center space-x-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Record Amendment</span>
                      </button>

                      <button
                        onClick={() => handleOpenDocViewer(r)}
                        className="px-3 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-bold flex items-center space-x-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Document</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: AI Clinical Decision Support & Medication Safety */}
      {activeTab === 'AI_CLINICAL_DECISION' && (
        <div className="space-y-6">
          {/* Medication Safety Engine */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                Clinical Decision Support
              </span>
              <h3 className="text-lg font-bold text-slate-900 mt-1">Drug Safety & Allergy Conflict Engine</h3>
              <p className="text-xs text-slate-500">
                Tests proposed prescriptions against patient's active allergies, duplicate therapies, and known dangerous drug interactions.
              </p>
            </div>

            <form onSubmit={handleCheckDrugSafety} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="Candidate drug to prescribe (e.g. Amoxicillin, Ibuprofen, Warfarin)..."
                value={candidateMedication}
                onChange={(e) => setCandidateMedication(e.target.value)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500"
              />
              <button
                type="submit"
                disabled={checkingSafety}
                className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs flex items-center justify-center space-x-1"
              >
                <Zap className="w-4 h-4" />
                <span>Run Safety Check</span>
              </button>
            </form>

            {safetyReport && (
              <div className={`p-4 rounded-2xl border text-xs space-y-2 ${
                safetyReport.status === 'DANGER' ? 'bg-rose-50 border-rose-200 text-rose-900' :
                safetyReport.status === 'WARNING' ? 'bg-amber-50 border-amber-200 text-amber-900' :
                'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}>
                <div className="font-bold text-sm flex items-center space-x-1.5">
                  {safetyReport.status === 'DANGER' && <AlertTriangle className="w-4 h-4 text-rose-600" />}
                  {safetyReport.status === 'WARNING' && <AlertCircle className="w-4 h-4 text-amber-600" />}
                  {safetyReport.status === 'SAFE' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                  <span>Safety Status: {safetyReport.status} ({safetyReport.alerts_count} Alerts Detected)</span>
                </div>

                {safetyReport.alerts?.map((al: any, idx: number) => (
                  <div key={idx} className="p-3 bg-white/80 rounded-xl border border-rose-200 text-xs space-y-1">
                    <div className="font-bold text-rose-950 flex items-center space-x-1.5">
                      <span className="px-1.5 py-0.5 bg-rose-600 text-white rounded text-[10px]">{al.severity}</span>
                      <span>{al.trigger}</span>
                    </div>
                    <p className="text-slate-700">{al.message}</p>
                  </div>
                ))}

                <p className="text-[10px] text-slate-500 pt-1 italic">{safetyReport.disclaimer}</p>
              </div>
            )}
          </div>

          {/* AI Extracted Facts Verification */}
          {aiSummary && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base text-slate-900">Extracted Clinical Facts & Verification</h3>
                  <p className="text-xs text-slate-500">
                    Review and verify AI-extracted items from patient reports to convert them to clinician-verified facts.
                  </p>
                </div>
                <button
                  onClick={() => onOpenExplainer('hba1c')}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-brand-700"
                >
                  Medical Terminology Explainer
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {aiSummary.categorized_facts?.diagnoses?.map((d: any) => (
                  <div key={d.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-start justify-between text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Diagnosis</span>
                      <h5 className="font-bold text-slate-900 text-sm mt-0.5">{d.name}</h5>
                      <p className="text-slate-600 text-[11px] mt-0.5">{d.detail}</p>
                      <span className={`inline-block mt-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                        d.provenance === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {d.provenance}
                      </span>
                    </div>

                    {d.provenance !== 'VERIFIED' && (
                      <button
                        onClick={() => handleVerifyFact(d.id)}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Verify Fact</span>
                      </button>
                    )}
                  </div>
                ))}

                {aiSummary.categorized_facts?.medications?.map((m: any) => (
                  <div key={m.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-start justify-between text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-teal-600">Medication</span>
                      <h5 className="font-bold text-slate-900 text-sm mt-0.5">{m.name}</h5>
                      <p className="text-slate-600 text-[11px] mt-0.5">{m.detail}</p>
                      <span className={`inline-block mt-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                        m.provenance === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {m.provenance}
                      </span>
                    </div>

                    {m.provenance !== 'VERIFIED' && (
                      <button
                        onClick={() => handleVerifyFact(m.id)}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Verify Fact</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Clinician Staff Management (Hospital Admin) */}
      {activeTab === 'CLINICIAN_STAFF' && user.role === 'HOSPITAL_ADMIN' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div>
              <h3 className="font-bold text-base text-slate-900">Hospital Clinician Staff</h3>
              <p className="text-xs text-slate-500 mt-1">
                Authorized doctors affiliated with {user.profile?.hospital_name || 'this health facility'}.
              </p>
            </div>
            <button
              onClick={() => setShowAddClinicianModal(true)}
              className="px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center space-x-1.5 flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Onboard New Clinician</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="p-4">Doctor Name</th>
                  <th className="p-4">License Number</th>
                  <th className="p-4">Specialization</th>
                  <th className="p-4">Department</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clinicians.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/50">
                    <td className="p-4 font-bold text-slate-900">
                      <div>Dr. {c.full_name}</div>
                      <div className="text-[10px] text-slate-400 font-normal">{c.email}</div>
                    </td>
                    <td className="p-4 font-mono font-bold text-slate-700">{c.license_number}</td>
                    <td className="p-4 text-slate-600">{c.specialization}</td>
                    <td className="p-4 text-slate-600">{c.department}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        c.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {c.is_active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleToggleClinician(c.id)}
                        className={`text-xs font-bold hover:underline ${
                          c.is_active ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {c.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Emergency Break-Glass Modal */}
      {showEmergencyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 sm:p-8 border-2 border-amber-400">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100 text-amber-600">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-6 h-6 text-amber-700" />
              </div>
              <div>
                <h3 className="font-black text-lg text-slate-900">Initiate Break-Glass Emergency Access</h3>
                <p className="text-xs text-amber-800 font-medium">Option B: Immediate Hospital Records Access</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 my-4 leading-relaxed">
              You are requesting immediate read-only access to Patient <strong>{patientHealthId}</strong>'s historical hospital records without waiting for patient or second doctor consent. Every access is logged, creates a 30-minute time-limited session, and is flagged for retrospective 24-hour administrator review.
            </p>

            <form onSubmit={handleInitiateEmergency} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-800 block mb-1">
                  Mandatory Emergency Clinical Justification *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. Unconscious patient brought to ER following acute polytrauma/stroke. Immediate historical records required for emergency resuscitation."
                  value={emergencyReason}
                  onChange={(e) => setEmergencyReason(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="pt-2 flex space-x-2">
                <button
                  type="button"
                  onClick={() => setShowEmergencyModal(false)}
                  className="w-1/2 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingEmergency || emergencyReason.length < 15}
                  className="w-1/2 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700 text-white font-bold disabled:opacity-50"
                >
                  {submittingEmergency ? 'Authorizing Break-Glass...' : 'Confirm Break-Glass Access'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Emergency Extension Modal */}
      {showExtendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="font-bold text-lg text-slate-900 mb-1">Extend Emergency Access (+30 Min)</h3>
            <p className="text-xs text-slate-500 mb-4">
              Requires clinician reauthentication password and documented justification.
            </p>

            <form onSubmit={handleExtendEmergency} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Reauthentication Password *</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={reauthPassword}
                  onChange={(e) => setReauthPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Extension Clinical Justification *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ongoing emergency surgical intervention in OT"
                  value={extendReason}
                  onChange={(e) => setExtendReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="pt-3 flex space-x-2">
                <button
                  type="button"
                  onClick={() => setShowExtendModal(false)}
                  className="w-1/2 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={extending}
                  className="w-1/2 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold"
                >
                  {extending ? 'Verifying...' : 'Extend Session'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hospital Record Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200">
            <h3 className="font-bold text-lg text-slate-900 mb-1">Upload Hospital Clinical Record</h3>
            <p className="text-xs text-slate-500 mb-4">
              Uploaded on behalf of {user.profile?.hospital_name || 'Hospital'}.
            </p>

            <form onSubmit={handleUploadHospitalRecord} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Record Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ICU Admission Note & Blood Gas Analysis"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Record Type</label>
                  <select
                    value={uploadType}
                    onChange={(e) => setUploadType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="DISCHARGE_SUMMARY">Discharge Summary</option>
                    <option value="PRESCRIPTION">Prescription</option>
                    <option value="LAB_RESULT">Laboratory Result</option>
                    <option value="SCAN_IMAGING">Imaging / Radiology</option>
                    <option value="TREATMENT_REPORT">Treatment Report</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Record Date</label>
                  <input
                    type="date"
                    required
                    value={uploadDate}
                    onChange={(e) => setUploadDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Clinical Description</label>
                <textarea
                  rows={2}
                  placeholder="Clinical findings, diagnosis, vitals..."
                  value={uploadDesc}
                  onChange={(e) => setUploadDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Document File (PDF, TXT, PNG, JPG) *</label>
                <input
                  type="file"
                  required
                  accept=".pdf,.txt,.png,.jpg,.jpeg"
                  onChange={(e) => setUploadFile(e.target.files ? e.target.files[0] : null)}
                  className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
                />
              </div>

              <div className="pt-4 flex space-x-2">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="w-1/2 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="w-1/2 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold disabled:opacity-60"
                >
                  {uploading ? 'Processing...' : 'Upload & Link Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Attributable Amendment Modal */}
      {showAmendModal && amendingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="font-bold text-lg text-slate-900 mb-1">Record Attributable Amendment</h3>
            <p className="text-xs text-slate-500 mb-4">
              Historical records are immutable. Corrections are saved as a separate, traceable amendment citing this record.
            </p>

            <form onSubmit={handleRecordAmendment} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Amendment Title *</label>
                <input
                  type="text"
                  required
                  value={amendTitle}
                  onChange={(e) => setAmendTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Mandatory Clinical Amendment Reason *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="e.g. Corrected lab reference range discrepancy from initial interim report."
                  value={amendReason}
                  onChange={(e) => setAmendReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Corrected Details / Notes</label>
                <textarea
                  rows={2}
                  placeholder="Updated dosage, revised diagnosis, etc."
                  value={amendDesc}
                  onChange={(e) => setAmendDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="pt-3 flex space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAmendModal(false)}
                  className="w-1/2 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={amending || amendReason.length < 10}
                  className="w-1/2 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold"
                >
                  {amending ? 'Saving...' : 'Record Amendment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Onboard Clinician Modal (Hospital Admin) */}
      {showAddClinicianModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200">
            <h3 className="font-bold text-lg text-slate-900 mb-1">Onboard New Clinician</h3>
            <p className="text-xs text-slate-500 mb-4">
              Add a licensed doctor to your hospital facility roster.
            </p>

            <form onSubmit={handleAddClinician} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Doctor Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Dr. Ananya Rao"
                    value={newDocData.full_name}
                    onChange={(e) => setNewDocData({ ...newDocData, full_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Official Doctor Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="doctor@hospital.org"
                    value={newDocData.email}
                    onChange={(e) => setNewDocData({ ...newDocData, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Temporary Password *</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••••••"
                    value={newDocData.password}
                    onChange={(e) => setNewDocData({ ...newDocData, password: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Medical Council License Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="TSMC-2020-9941"
                    value={newDocData.license_number}
                    onChange={(e) => setNewDocData({ ...newDocData, license_number: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Specialization *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Critical Care Medicine"
                    value={newDocData.specialization}
                    onChange={(e) => setNewDocData({ ...newDocData, specialization: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div className="col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Hospital Department *</label>
                  <input
                    type="text"
                    required
                    placeholder="Emergency Trauma Centre"
                    value={newDocData.department}
                    onChange={(e) => setNewDocData({ ...newDocData, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="pt-4 flex space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAddClinicianModal(false)}
                  className="w-1/2 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold"
                >
                  Create Clinician Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Document Viewer Modal */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full p-6 border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-brand-100 text-brand-800">
                  {viewingRecord.source_type} RECORD
                </span>
                <h3 className="font-bold text-lg text-slate-900 mt-1">{viewingRecord.title}</h3>
                <div className="text-xs text-slate-400 mt-0.5">
                  Date: {viewingRecord.record_date} • {viewingRecord.file_name}
                </div>
              </div>
              <button
                onClick={() => setViewingRecord(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-base p-1"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto my-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 whitespace-pre-wrap">
              {loadingDoc ? 'Loading document stream...' : documentContent}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-400 font-mono text-[10px]">
                SHA-256 Checksum: {viewingRecord.file_hash}
              </span>
              <a
                href={api.getDownloadUrl(viewingRecord.id, emergencyToken || undefined)}
                target="_blank"
                rel="noreferrer"
                download={viewingRecord.file_name}
                className="px-4 py-2 bg-brand-600 text-white rounded-xl font-bold hover:bg-brand-700 flex items-center space-x-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Download Secure Report</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
