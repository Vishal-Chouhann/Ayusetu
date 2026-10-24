import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { 
  HeartPulse, Shield, FileText, Upload, Plus, AlertTriangle, 
  CheckCircle2, Clock, Calendar, Building2, Stethoscope, Lock, Eye, 
  Download, Sparkles, BookOpen, UserCheck, RefreshCw, AlertCircle
} from 'lucide-react';
import { api } from '../services/api';
import { MedicalRecord, PatientProfile, AccessGrant, Hospital } from '../types';
import { TerminologyExplainerModal } from '../components/TerminologyExplainerModal';

interface PatientDashboardProps {
  onOpenExplainer: (term?: string) => void;
}

export const PatientDashboard: React.FC<PatientDashboardProps> = ({ onOpenExplainer }) => {
  const [activeTab, setActiveTab] = useState<'HOSPITAL_RECORDS' | 'PERSONAL_RECORDS' | 'AI_SUMMARY' | 'CONSENT_GRANTS' | 'EMERGENCY_AUDIT'>('HOSPITAL_RECORDS');
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [hospitalRecords, setHospitalRecords] = useState<MedicalRecord[]>([]);
  const [patientRecords, setPatientRecords] = useState<MedicalRecord[]>([]);
  const [aiSummary, setAiSummary] = useState<any>(null);
  const [grants, setGrants] = useState<AccessGrant[]>([]);
  const [emergencyHistory, setEmergencyHistory] = useState<any[]>([]);
  const [verifiedHospitals, setVerifiedHospitals] = useState<Hospital[]>([]);
  const [loading, setLoading] = useState(true);

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadType, setUploadType] = useState('PERSONAL_DOCUMENT');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadDate, setUploadDate] = useState(new Date().toISOString().split('T')[0]);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);

  // Grant modal state
  const [showGrantModal, setShowGrantModal] = useState(false);
  const [selectedHospitalId, setSelectedHospitalId] = useState<number | ''>('');
  const [grantDuration, setGrantDuration] = useState(24);
  const [grantNotes, setGrantNotes] = useState('');
  const [granting, setGranting] = useState(false);

  // Document viewer modal state
  const [viewingRecord, setViewingRecord] = useState<MedicalRecord | null>(null);
  const [documentContent, setDocumentContent] = useState<string | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      setLoading(true);
      const prof = await api.getPatientProfile();
      setProfile(prof);

      const recs = await api.getPatientRecords();
      setHospitalRecords(recs.hospital_records || []);
      setPatientRecords(recs.patient_records || []);

      const sum = await api.getAISummary(prof.patient_health_id);
      setAiSummary(sum);

      const g = await api.getGrants();
      setGrants(g);

      const emg = await api.getEmergencyHistory();
      setEmergencyHistory(emg);

      const hosps = await api.getVerifiedHospitals();
      setVerifiedHospitals(hosps);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;

    setUploading(true);
    setUploadMessage(null);

    try {
      const formData = new FormData();
      formData.append('title', uploadTitle);
      formData.append('record_type', uploadType);
      formData.append('description', uploadDesc);
      formData.append('record_date', uploadDate);
      formData.append('file', uploadFile);

      const res = await api.patientUploadRecord(formData);
      setUploadMessage(res.message);
      setShowUploadModal(false);
      setUploadTitle('');
      setUploadDesc('');
      setUploadFile(null);
      await loadAllData();
    } catch (err: any) {
      alert(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleCreateGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHospitalId) return;

    setGranting(true);
    try {
      await api.createGrant({
        hospital_id: Number(selectedHospitalId),
        grant_type: 'FULL_CONSULTATION',
        duration_hours: grantDuration,
        notes: grantNotes,
      });
      setShowGrantModal(false);
      setSelectedHospitalId('');
      setGrantNotes('');
      const g = await api.getGrants();
      setGrants(g);
    } catch (err: any) {
      alert(err.message || 'Grant creation failed');
    } finally {
      setGranting(false);
    }
  };

  const handleRevokeGrant = async (grantId: number) => {
    if (!confirm('Are you sure you want to revoke this hospital consultation permission?')) return;
    try {
      await api.revokeGrant(grantId);
      const g = await api.getGrants();
      setGrants(g);
    } catch (err: any) {
      alert(err.message || 'Revocation failed');
    }
  };

  const handleOpenDocViewer = async (rec: MedicalRecord) => {
    setViewingRecord(rec);
    setLoadingDoc(true);
    try {
      const url = api.getDownloadUrl(rec.id);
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

  const handlePolicyChange = async (newPolicy: string) => {
    try {
      const updated = await api.updatePatientProfile({ emergency_sharing_policy: newPolicy });
      setProfile(updated);
    } catch (err: any) {
      alert(err.message || 'Policy update failed');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <RefreshCw className="w-6 h-6 animate-spin text-brand-600 mr-2" />
        <span>Loading unified patient records...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-20">
      {/* Patient Health Card & Emergency Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Digital Patient Health Card */}
        <div className="lg:col-span-2 bg-gradient-to-tr from-slate-900 via-brand-950 to-teal-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden flex flex-col justify-between">
          <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-full bg-teal-400/20 border border-teal-300/30 text-[11px] font-bold text-teal-200">
                <Shield className="w-3.5 h-3.5 text-teal-300" />
                <span>Verified National Patient Health Card</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">{profile?.full_name}</h2>
              <div className="flex items-center space-x-2 text-xs text-slate-300">
                <span>DOB: {profile?.date_of_birth}</span>
                <span>•</span>
                <span>Gender: {profile?.gender}</span>
                <span>•</span>
                <span className="font-bold text-teal-300">Blood: {profile?.blood_group || 'Unknown'}</span>
              </div>
              <div className="pt-2">
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Permanent Patient Health ID</div>
                <div className="text-xl sm:text-2xl font-mono font-bold text-white tracking-widest">{profile?.patient_health_id}</div>
              </div>
            </div>

            {/* Secure QR Code */}
            <div className="bg-white p-3 rounded-2xl shadow-lg text-slate-900 text-center flex-shrink-0">
              <QRCodeSVG
                value={`medivault://patient/${profile?.patient_health_id}?token=${profile?.card_security_token || 'secure'}`}
                size={110}
                level="M"
              />
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500 mt-1.5">
                Scan To Identify
              </div>
            </div>
          </div>

          <div className="relative z-10 pt-6 mt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300">
            <div>
              <span className="text-slate-400">Emergency Contact: </span>
              <span className="font-bold text-white">{profile?.emergency_contact_name || 'Not provided'} </span>
              <span>({profile?.emergency_contact_phone || 'N/A'})</span>
            </div>
            <div className="text-[11px] text-teal-200 flex items-center space-x-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-teal-300" />
              <span>QR Code strictly identifies account; never exposes records directly</span>
            </div>
          </div>
        </div>

        {/* Emergency Sharing Policy Card */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 text-amber-600 mb-2 font-bold text-sm">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <span>Emergency Access Policy</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Define whether authorized ER doctors can view only official <strong>Hospital Records</strong> or also include your <strong>Private Personal Uploads</strong> during break-glass life-threatening emergencies.
            </p>

            <div className="mt-4 space-y-2">
              <label className="flex items-center space-x-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs">
                <input
                  type="radio"
                  name="policy"
                  value="HOSPITAL_ONLY"
                  checked={profile?.emergency_sharing_policy === 'HOSPITAL_ONLY'}
                  onChange={() => handlePolicyChange('HOSPITAL_ONLY')}
                  className="text-brand-600"
                />
                <div>
                  <div className="font-bold text-slate-800">Hospital History Only (Option B)</div>
                  <div className="text-[10px] text-slate-500">Only verified hospital-uploaded records are unlocked.</div>
                </div>
              </label>

              <label className="flex items-center space-x-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs">
                <input
                  type="radio"
                  name="policy"
                  value="ALL_RECORDS_ON_EMERGENCY"
                  checked={profile?.emergency_sharing_policy === 'ALL_RECORDS_ON_EMERGENCY'}
                  onChange={() => handlePolicyChange('ALL_RECORDS_ON_EMERGENCY')}
                  className="text-brand-600"
                />
                <div>
                  <div className="font-bold text-slate-800">All Records (Include Personal)</div>
                  <div className="text-[10px] text-slate-500">Includes personal uploads in emergency break-glass sessions.</div>
                </div>
              </label>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Break-Glass Overrides:</span>
            <span className="font-bold text-brand-700">{emergencyHistory.length} Event(s) Logged</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 space-x-2 overflow-x-auto pb-1 text-sm font-bold">
        <button
          onClick={() => setActiveTab('HOSPITAL_RECORDS')}
          className={`py-3 px-4 rounded-xl transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'HOSPITAL_RECORDS'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Hospital-Uploaded Records ({hospitalRecords.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('PERSONAL_RECORDS')}
          className={`py-3 px-4 rounded-xl transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'PERSONAL_RECORDS'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Personal Uploads ({patientRecords.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('AI_SUMMARY')}
          className={`py-3 px-4 rounded-xl transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'AI_SUMMARY'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>AI Health Summary & Timeline</span>
        </button>

        <button
          onClick={() => setActiveTab('CONSENT_GRANTS')}
          className={`py-3 px-4 rounded-xl transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'CONSENT_GRANTS'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Lock className="w-4 h-4" />
          <span>Sharing & Consent ({grants.filter(g => g.status === 'ACTIVE').length} Active)</span>
        </button>

        <button
          onClick={() => setActiveTab('EMERGENCY_AUDIT')}
          className={`py-3 px-4 rounded-xl transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'EMERGENCY_AUDIT'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <span>Emergency Access Audit ({emergencyHistory.length})</span>
        </button>
      </div>

      {/* Tab 1: Hospital-Uploaded Records */}
      {activeTab === 'HOSPITAL_RECORDS' && (
        <div className="space-y-4">
          <div className="bg-blue-50/60 p-4 rounded-2xl border border-blue-200 text-xs text-blue-900 flex items-start space-x-3">
            <Building2 className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Official Hospital Clinical Documents</div>
              <p className="text-slate-600 mt-0.5">
                Uploaded by authenticated clinicians across participating hospitals (Apollo, Yashoda, etc.). Hospitals cannot alter or delete each other's records; corrections are logged as attributable amendments.
              </p>
            </div>
          </div>

          {hospitalRecords.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center text-slate-400 border border-slate-200">
              No hospital-uploaded medical records recorded yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {hospitalRecords.map((r) => (
                <div key={r.id} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow transition-shadow flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                        {r.record_type.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-slate-400 flex items-center space-x-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{r.record_date}</span>
                      </span>
                    </div>

                    <h4 className="text-base font-bold text-slate-900">{r.title}</h4>
                    {r.description && <p className="text-xs text-slate-600 line-clamp-2">{r.description}</p>}

                    <div className="pt-2 text-xs text-slate-500 space-y-1">
                      <div className="flex items-center space-x-1.5 text-slate-700 font-medium">
                        <Building2 className="w-3.5 h-3.5 text-brand-600" />
                        <span>{r.hospital_name || 'Participating Hospital'}</span>
                      </div>
                      {r.clinician_name && (
                        <div className="flex items-center space-x-1.5 text-slate-600">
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
                    <span className="text-[10px] font-mono text-slate-400 truncate max-w-[150px]">
                      Hash: {r.file_hash.substring(0, 12)}...
                    </span>
                    <button
                      onClick={() => handleOpenDocViewer(r)}
                      className="px-3 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-bold flex items-center space-x-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Report</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Personal Records */}
      {activeTab === 'PERSONAL_RECORDS' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-teal-50/60 p-4 rounded-2xl border border-teal-200 text-xs text-teal-900">
            <div className="flex items-start space-x-3">
              <Lock className="w-5 h-5 text-teal-600 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Private Patient-Uploaded Documents</div>
                <p className="text-slate-600 mt-0.5">
                  Your external lab tests, previous prescriptions, and personal scans. These documents are completely private and <strong>never visible to hospitals by default</strong> unless you explicitly grant access.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowUploadModal(true)}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center space-x-1.5 flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Upload Personal Record</span>
            </button>
          </div>

          {patientRecords.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center text-slate-400 border border-slate-200">
              You have not uploaded any personal medical records yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {patientRecords.map((r) => (
                <div key={r.id} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow transition-shadow flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-teal-100 text-teal-800">
                        Personal Document
                      </span>
                      <span className="text-xs text-slate-400 flex items-center space-x-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{r.record_date}</span>
                      </span>
                    </div>

                    <h4 className="text-base font-bold text-slate-900">{r.title}</h4>
                    {r.description && <p className="text-xs text-slate-600 line-clamp-2">{r.description}</p>}

                    <div className="text-xs text-slate-500">
                      <span>Source: Patient Upload (Private)</span>
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] font-mono text-slate-400 truncate max-w-[150px]">
                      Hash: {r.file_hash.substring(0, 12)}...
                    </span>
                    <button
                      onClick={() => handleOpenDocViewer(r)}
                      className="px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-bold flex items-center space-x-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Document</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: AI Summary & Clinical Timeline */}
      {activeTab === 'AI_SUMMARY' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-brand-50 to-teal-50 p-6 rounded-3xl border border-brand-200 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-brand-900 font-bold text-base">
                <Sparkles className="w-5 h-5 text-brand-600" />
                <span>AI-Assisted Unified Medical Synthesis</span>
              </div>
              <button
                onClick={() => onOpenExplainer('hypertension')}
                className="px-3 py-1.5 rounded-xl bg-white text-xs font-bold text-brand-700 border border-brand-200 hover:bg-brand-50 shadow-sm flex items-center space-x-1"
              >
                <BookOpen className="w-4 h-4 text-brand-600" />
                <span>Medical Dictionary (Telugu & English)</span>
              </button>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed font-medium">
              {aiSummary?.summary_text || 'Synthesizing historical records across all participating health facilities...'}
            </p>

            <div className="flex flex-wrap gap-2 text-[11px] pt-1">
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Verified by Clinician: {aiSummary?.metrics?.verified_facts_count || 0}</span>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold flex items-center space-x-1">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>AI Extracted (Unverified): {aiSummary?.metrics?.ai_extracted_unverified_count || 0}</span>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center space-x-1">
                <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                <span>Patient Entered: {aiSummary?.metrics?.patient_entered_count || 0}</span>
              </span>
            </div>
          </div>

          {/* Categorized Clinical Facts */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Allergies Card */}
            <div className="bg-white rounded-2xl p-6 border border-rose-200 shadow-sm space-y-3">
              <div className="flex items-center space-x-2 text-rose-700 font-bold text-sm">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>Documented Allergies</span>
              </div>
              {aiSummary?.categorized_facts?.allergies?.length === 0 ? (
                <div className="text-xs text-slate-400">No active allergies documented.</div>
              ) : (
                <div className="space-y-2">
                  {aiSummary?.categorized_facts?.allergies?.map((a: any) => (
                    <div key={a.id} className="p-3 rounded-xl bg-rose-50 border border-rose-100 text-xs">
                      <div className="font-bold text-rose-900">{a.name}</div>
                      <div className="text-[11px] text-rose-700 mt-0.5">{a.detail}</div>
                      <span className="inline-block mt-1 text-[9px] font-bold uppercase tracking-wider text-rose-800 bg-rose-200/60 px-1.5 py-0.5 rounded">
                        {a.provenance}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active Diagnoses Card */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm">
                <HeartPulse className="w-4 h-4 text-brand-600" />
                <span>Active Diagnoses</span>
              </div>
              {aiSummary?.categorized_facts?.diagnoses?.length === 0 ? (
                <div className="text-xs text-slate-400">No diagnoses documented.</div>
              ) : (
                <div className="space-y-2">
                  {aiSummary?.categorized_facts?.diagnoses?.map((d: any) => (
                    <div key={d.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{d.name}</span>
                        <button
                          onClick={() => onOpenExplainer(d.name)}
                          className="text-[10px] text-brand-600 hover:underline font-bold"
                        >
                          Explain (తెలుగు)
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">{d.detail}</div>
                      <span className="inline-block mt-1 text-[9px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">
                        {d.provenance}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active Medications Card */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm">
                <Stethoscope className="w-4 h-4 text-teal-600" />
                <span>Prescribed Medications</span>
              </div>
              {aiSummary?.categorized_facts?.medications?.length === 0 ? (
                <div className="text-xs text-slate-400">No active medications recorded.</div>
              ) : (
                <div className="space-y-2">
                  {aiSummary?.categorized_facts?.medications?.map((m: any) => (
                    <div key={m.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{m.name}</span>
                        <button
                          onClick={() => onOpenExplainer(m.name)}
                          className="text-[10px] text-teal-600 hover:underline font-bold"
                        >
                          Explain
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">{m.detail}</div>
                      <span className="inline-block mt-1 text-[9px] font-bold uppercase tracking-wider text-teal-800 bg-teal-100 px-1.5 py-0.5 rounded">
                        {m.provenance}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Consent & Access Grants */}
      {activeTab === 'CONSENT_GRANTS' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div>
              <h3 className="font-bold text-base text-slate-900">Hospital Consultation Access Grants</h3>
              <p className="text-xs text-slate-500 mt-1">
                Grant temporary consultation access to participating hospitals or doctors. You can revoke access at any time.
              </p>
            </div>
            <button
              onClick={() => setShowGrantModal(true)}
              className="px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center space-x-1.5 flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Grant New Access</span>
            </button>
          </div>

          {grants.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center text-slate-400 border border-slate-200">
              No active sharing grants configured.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="p-4">Hospital / Clinician</th>
                    <th className="p-4">Access Scope</th>
                    <th className="p-4">Granted Date</th>
                    <th className="p-4">Expires At</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {grants.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50/50">
                      <td className="p-4 font-bold text-slate-900">
                        {g.hospital_name || (g.clinician_name ? `Dr. ${g.clinician_name}` : 'All Participating')}
                      </td>
                      <td className="p-4 text-slate-600">
                        {g.grant_type.replace('_', ' ')}
                      </td>
                      <td className="p-4 text-slate-500">
                        {new Date(g.granted_at).toLocaleDateString()}
                      </td>
                      <td className="p-4 text-slate-500 font-mono">
                        {new Date(g.expires_at).toLocaleString()}
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          g.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' :
                          g.status === 'REVOKED' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {g.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        {g.status === 'ACTIVE' && (
                          <button
                            onClick={() => handleRevokeGrant(g.id)}
                            className="text-xs font-bold text-rose-600 hover:text-rose-800 hover:underline"
                          >
                            Revoke Access
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Emergency Break-Glass Notifications */}
      {activeTab === 'EMERGENCY_AUDIT' && (
        <div className="space-y-4">
          <div className="bg-amber-50/80 p-5 rounded-2xl border border-amber-200 text-xs text-amber-900 space-y-1">
            <div className="font-bold flex items-center space-x-1.5 text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Full Transparency: Emergency Break-Glass Audit Trail</span>
            </div>
            <p className="text-amber-800">
              Whenever a doctor accesses your records during a life-threatening medical emergency without your consent, it is logged here with full clinician attribution, reason, and hospital identification. Every override is submitted for retrospective audit.
            </p>
          </div>

          {emergencyHistory.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center text-slate-400 border border-slate-200">
              No emergency overrides have occurred on your medical records portfolio.
            </div>
          ) : (
            <div className="space-y-3">
              {emergencyHistory.map((s) => (
                <div key={s.id} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-slate-900 text-sm">{s.hospital_name}</span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-600 font-medium">Dr. {s.clinician_name}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        s.status === 'ACTIVE' ? 'bg-amber-100 text-amber-800 animate-pulse' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {s.status}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-slate-700">
                      <span className="font-bold">Documented Clinical Justification: </span>
                      {s.reason}
                    </div>

                    <div className="text-[11px] text-slate-400 flex items-center space-x-3 pt-1">
                      <span>Initiated: {new Date(s.started_at).toLocaleString()}</span>
                      <span>•</span>
                      <span>Records Accessed: {s.records_accessed_count}</span>
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0 text-xs">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                      Patient Notified
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200">
            <h3 className="font-bold text-lg text-slate-900 mb-1">Upload Personal Medical Record</h3>
            <p className="text-xs text-slate-500 mb-4">
              Stored privately in your personal vault. OCR will automatically extract dates, medications, and diagnoses.
            </p>

            <form onSubmit={handleUploadSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Document Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Previous Blood Test from Metropolis"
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
                    <option value="PERSONAL_DOCUMENT">Personal Document</option>
                    <option value="LAB_RESULT">External Lab Result</option>
                    <option value="PRESCRIPTION">Old Prescription</option>
                    <option value="SCAN_IMAGING">Scan / Imaging</option>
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
                <label className="font-bold text-slate-700 block mb-1">Description / Notes</label>
                <textarea
                  rows={2}
                  placeholder="Additional context or doctor comments..."
                  value={uploadDesc}
                  onChange={(e) => setUploadDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Select File (PDF, TXT, PNG, JPG) *</label>
                <input
                  type="file"
                  required
                  accept=".pdf,.txt,.png,.jpg,.jpeg"
                  onChange={(e) => setUploadFile(e.target.files ? e.target.files[0] : null)}
                  className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100"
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
                  className="w-1/2 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold disabled:opacity-60"
                >
                  {uploading ? 'Processing OCR...' : 'Upload & Analyze'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grant Modal */}
      {showGrantModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="font-bold text-lg text-slate-900 mb-1">Grant Hospital Consultation Access</h3>
            <p className="text-xs text-slate-500 mb-4">
              Authorize a verified hospital to view your hospital medical records during your consultation.
            </p>

            <form onSubmit={handleCreateGrant} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Select Hospital *</label>
                <select
                  required
                  value={selectedHospitalId}
                  onChange={(e) => setSelectedHospitalId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">-- Choose Verified Hospital --</option>
                  {verifiedHospitals.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.nin})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Access Duration</label>
                <select
                  value={grantDuration}
                  onChange={(e) => setGrantDuration(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value={12}>12 Hours</option>
                  <option value={24}>24 Hours (Standard Consultation)</option>
                  <option value={72}>72 Hours</option>
                  <option value={168}>7 Days (Follow-up Care)</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Consultation Purpose / Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Routine cardiology follow-up visit"
                  value={grantNotes}
                  onChange={(e) => setGrantNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="pt-3 flex space-x-2">
                <button
                  type="button"
                  onClick={() => setShowGrantModal(false)}
                  className="w-1/2 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={granting || !selectedHospitalId}
                  className="w-1/2 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold disabled:opacity-50"
                >
                  {granting ? 'Granting...' : 'Authorize Access'}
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
                href={api.getDownloadUrl(viewingRecord.id)}
                target="_blank"
                rel="noreferrer"
                download={viewingRecord.file_name}
                className="px-4 py-2 bg-brand-600 text-white rounded-xl font-bold hover:bg-brand-700 flex items-center space-x-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Download Secure File</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
