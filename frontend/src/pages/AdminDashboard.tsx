import React, { useState, useEffect } from 'react';
import { 
  Shield, Building2, AlertTriangle, FileText, CheckCircle2, 
  XCircle, Clock, Search, Filter, ShieldAlert, Eye, RefreshCw, AlertCircle, Lock
} from 'lucide-react';
import { api } from '../services/api';
import { Hospital, AuditLog, EmergencySession } from '../types';

export const AdminDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'HOSPITALS' | 'EMERGENCY_REVIEWS' | 'AUDIT_LOGS'>('HOSPITALS');
  const [stats, setStats] = useState<any>(null);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [emergencySessions, setEmergencySessions] = useState<EmergencySession[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Review modal state
  const [reviewingSession, setReviewingSession] = useState<EmergencySession | null>(null);
  const [reviewStatus, setReviewStatus] = useState<'AUDITED_LEGITIMATE' | 'FLAGGED_SUSPICIOUS'>('AUDITED_LEGITIMATE');
  const [reviewNotes, setReviewNotes] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Rejection modal state
  const [rejectingHospitalId, setRejectingHospitalId] = useState<number | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Audit filter state
  const [selectedSeverity, setSelectedSeverity] = useState('');
  const [selectedEventType, setSelectedEventType] = useState('');

  useEffect(() => {
    loadAllAdminData();
  }, [selectedSeverity, selectedEventType]);

  const loadAllAdminData = async () => {
    try {
      setLoading(true);
      const s = await api.getSystemStats();
      setStats(s);

      const h = await api.getAdminHospitals();
      setHospitals(h);

      const emg = await api.getEmergencyReviews();
      setEmergencySessions(emg);

      const logs = await api.getAuditLogs(100, selectedSeverity || undefined, selectedEventType || undefined);
      setAuditLogs(logs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyHospital = async (hospitalId: number, action: 'APPROVE' | 'REJECT', reason?: string) => {
    try {
      await api.verifyHospital(hospitalId, action, reason);
      setRejectingHospitalId(null);
      setRejectionReason('');
      await loadAllAdminData();
      alert(`Hospital facility application ${action === 'APPROVE' ? 'Approved & Activated' : 'Rejected'}.`);
    } catch (err: any) {
      alert(err.message || 'Verification failed');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingSession) return;

    setSubmittingReview(true);
    try {
      await api.submitReview(reviewingSession.id, {
        review_status: reviewStatus,
        review_notes: reviewNotes,
      });
      setReviewingSession(null);
      setReviewNotes('');
      await loadAllAdminData();
      alert('Retrospective emergency review audit recorded successfully.');
    } catch (err: any) {
      alert(err.message || 'Review submission failed');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <RefreshCw className="w-6 h-6 animate-spin text-brand-600 mr-2" />
        <span>Loading platform administration console...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-20">
      {/* Admin Security Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/30 text-xs font-bold">
            <Shield className="w-4 h-4 text-rose-400" />
            <span>Platform Governance & Compliance Console</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">System Administrator Dashboard</h2>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            Verify hospital facilities, audit critical break-glass emergency overrides, and supervise platform activity logs.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white/10 border border-white/10 text-xs text-slate-300 max-w-sm">
          <div className="flex items-center space-x-1.5 text-rose-300 font-bold mb-1">
            <Lock className="w-4 h-4" />
            <span>Enforced Privacy Protection</span>
          </div>
          Platform administrators cannot view or download medical records. Record access is strictly limited to patients and authorized clinicians.
        </div>
      </div>

      {/* System Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Verified Hospitals</div>
          <div className="text-2xl font-black text-slate-900">
            {stats?.verified_hospitals || 0}
            <span className="text-xs font-semibold text-amber-600 ml-2">
              ({stats?.pending_hospitals || 0} Pending)
            </span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Registered Patients</div>
          <div className="text-2xl font-black text-brand-600">{stats?.patients || 0}</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Active Clinicians</div>
          <div className="text-2xl font-black text-emerald-600">{stats?.active_clinicians || 0}</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Emergency Overrides</div>
          <div className="text-2xl font-black text-amber-600">
            {stats?.emergency_sessions_total || 0}
            {stats?.flagged_suspicious_overrides > 0 && (
              <span className="text-xs font-bold text-rose-600 ml-2">
                ({stats.flagged_suspicious_overrides} Suspicious)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 space-x-2 overflow-x-auto pb-1 text-sm font-bold">
        <button
          onClick={() => setActiveTab('HOSPITALS')}
          className={`py-3 px-4 rounded-xl transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'HOSPITALS'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Hospital Verification Queue ({hospitals.filter(h => h.verification_status === 'PENDING').length} Pending)</span>
        </button>

        <button
          onClick={() => setActiveTab('EMERGENCY_REVIEWS')}
          className={`py-3 px-4 rounded-xl transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'EMERGENCY_REVIEWS'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <span>Emergency Access Audit ({emergencySessions.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('AUDIT_LOGS')}
          className={`py-3 px-4 rounded-xl transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'AUDIT_LOGS'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Tamper-Resistant Audit Trail</span>
        </button>
      </div>

      {/* Tab 1: Hospital Facility Verification */}
      {activeTab === 'HOSPITALS' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="p-4">Hospital Name & NIN</th>
                  <th className="p-4">Location</th>
                  <th className="p-4">Official Contact</th>
                  <th className="p-4">Registration Date</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Verification Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {hospitals.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/50">
                    <td className="p-4 font-bold text-slate-900">
                      <div>{h.name}</div>
                      <div className="text-[10px] font-mono text-brand-600 font-normal">NIN: {h.nin}</div>
                    </td>
                    <td className="p-4 text-slate-600">
                      <div>{h.city}, {h.state}</div>
                      <div className="text-[10px] text-slate-400">{h.address}</div>
                    </td>
                    <td className="p-4 text-slate-600">
                      <div>{h.official_email}</div>
                      <div className="text-[10px] text-slate-400">{h.official_phone}</div>
                    </td>
                    <td className="p-4 text-slate-500">
                      {new Date(h.created_at).toLocaleDateString()}
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        h.verification_status === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800' :
                        h.verification_status === 'PENDING' ? 'bg-amber-100 text-amber-800' :
                        'bg-rose-100 text-rose-800'
                      }`}>
                        {h.verification_status}
                      </span>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      {h.verification_status === 'PENDING' ? (
                        <>
                          <button
                            onClick={() => handleVerifyHospital(h.id, 'APPROVE')}
                            className="px-3 py-1 bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700 shadow-sm"
                          >
                            Approve Facility
                          </button>
                          <button
                            onClick={() => setRejectingHospitalId(h.id)}
                            className="px-3 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg font-bold hover:bg-rose-100"
                          >
                            Reject
                          </button>
                        </>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">
                          {h.verification_status === 'VERIFIED' ? 'Facility Active' : 'Application Rejected'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Emergency Access Retrospective Review (Requirement 5.9) */}
      {activeTab === 'EMERGENCY_REVIEWS' && (
        <div className="space-y-4">
          <div className="bg-amber-50/70 p-5 rounded-2xl border border-amber-200 text-xs text-amber-900 space-y-1">
            <div className="font-bold flex items-center space-x-1.5 text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Mandatory Retrospective Review — 24-Hour Review Target</span>
            </div>
            <p className="text-amber-800">
              Section 5.9: Administrators audit every break-glass override. Review documented clinical justification, clinician identity, and patient health ID, then sign off as Audited Legitimate or Flag as Suspicious.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="p-4">Clinician & Hospital</th>
                  <th className="p-4">Patient Health ID</th>
                  <th className="p-4">Clinical Justification</th>
                  <th className="p-4">Session Details</th>
                  <th className="p-4">Review Status</th>
                  <th className="p-4 text-right">Audit Sign-off</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {emergencySessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/50">
                    <td className="p-4 font-bold text-slate-900">
                      <div>Dr. {s.clinician_name}</div>
                      <div className="text-[10px] text-slate-500 font-normal">{s.hospital_name}</div>
                    </td>
                    <td className="p-4 font-mono font-bold text-brand-700">
                      <div>{s.patient_health_id}</div>
                      <div className="text-[10px] text-slate-400 font-normal">{s.patient_name}</div>
                    </td>
                    <td className="p-4 text-slate-700 max-w-xs">
                      <p className="line-clamp-2">{s.reason}</p>
                    </td>
                    <td className="p-4 text-slate-500 text-[11px] space-y-0.5">
                      <div>Started: {new Date(s.started_at).toLocaleString()}</div>
                      <div>Records Accessed: <strong>{s.records_accessed_count}</strong></div>
                      <div>Extensions: <strong>{s.extension_count}</strong></div>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        s.review_status === 'AUDITED_LEGITIMATE' ? 'bg-emerald-100 text-emerald-800' :
                        s.review_status === 'FLAGGED_SUSPICIOUS' ? 'bg-rose-100 text-rose-800' :
                        'bg-amber-100 text-amber-800'
                      }`}>
                        {s.review_status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => {
                          setReviewingSession(s);
                          setReviewStatus(s.review_status === 'FLAGGED_SUSPICIOUS' ? 'FLAGGED_SUSPICIOUS' : 'AUDITED_LEGITIMATE');
                          setReviewNotes(s.review_notes || '');
                        }}
                        className="px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-xs font-bold"
                      >
                        {s.review_status === 'PENDING_REVIEW' ? 'Audit Session' : 'Update Audit'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Audit Trail Explorer */}
      {activeTab === 'AUDIT_LOGS' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-2xl border border-slate-200 text-xs">
            <span className="font-bold text-slate-700 flex items-center space-x-1">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span>Filter Logs:</span>
            </span>

            <select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
            >
              <option value="">All Severities</option>
              <option value="INFO">INFO</option>
              <option value="WARNING">WARNING</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="AUDIT">AUDIT</option>
            </select>

            <select
              value={selectedEventType}
              onChange={(e) => setSelectedEventType(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
            >
              <option value="">All Event Types</option>
              <option value="EMERGENCY_ACCESS_INITIATED">Emergency Access Initiated</option>
              <option value="RECORD_VIEW">Record View</option>
              <option value="RECORD_UPLOAD">Record Upload</option>
              <option value="ACCESS_DENIED">Access Denied</option>
              <option value="LOGIN_SUCCESS">Login Success</option>
              <option value="PERMISSION_GRANTED">Permission Granted</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="p-4">Timestamp</th>
                  <th className="p-4">Event Type</th>
                  <th className="p-4">Severity</th>
                  <th className="p-4">User / Actor</th>
                  <th className="p-4">Action Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/50">
                    <td className="p-4 text-slate-400 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="p-4 font-bold text-slate-800 font-sans">
                      {log.event_type}
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        log.severity === 'CRITICAL' ? 'bg-rose-100 text-rose-800' :
                        log.severity === 'WARNING' ? 'bg-amber-100 text-amber-800' :
                        log.severity === 'AUDIT' ? 'bg-purple-100 text-purple-800' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {log.severity}
                      </span>
                    </td>
                    <td className="p-4 text-slate-600 font-sans">
                      <div>{log.user_email || 'System'}</div>
                      <div className="text-[10px] text-slate-400">{log.user_role}</div>
                    </td>
                    <td className="p-4 text-slate-700 font-sans max-w-md">
                      {log.action_details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Review Emergency Modal */}
      {reviewingSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200">
            <h3 className="font-bold text-lg text-slate-900 mb-1">Retrospective Emergency Access Audit</h3>
            <p className="text-xs text-slate-500 mb-4">
              Session #{reviewingSession.id} • Dr. {reviewingSession.clinician_name} ({reviewingSession.hospital_name})
            </p>

            <form onSubmit={handleSubmitReview} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Documented Clinician Justification</label>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-700 italic">
                  "{reviewingSession.reason}"
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Audit Outcome *</label>
                <select
                  value={reviewStatus}
                  onChange={(e: any) => setReviewStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="AUDITED_LEGITIMATE">AUDITED LEGITIMATE — Genuine Medical Emergency</option>
                  <option value="FLAGGED_SUSPICIOUS">FLAGGED SUSPICIOUS — Requires Compliance Inquiry</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Auditor Review Notes *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Document review confirmation, clinical circumstances, or inquiry findings..."
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="pt-3 flex space-x-2">
                <button
                  type="button"
                  onClick={() => setReviewingSession(null)}
                  className="w-1/2 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-1/2 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold"
                >
                  {submittingReview ? 'Submitting...' : 'Sign Off Audit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Hospital Modal */}
      {rejectingHospitalId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="font-bold text-lg text-slate-900 mb-1">Reject Health Facility Registration</h3>
            <p className="text-xs text-slate-500 mb-4">
              State the reason why this facility does not meet registration criteria.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Rejection Reason *</label>
                <textarea
                  rows={3}
                  placeholder="e.g. Invalid NIN format or facility physical verification failed."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="pt-3 flex space-x-2">
                <button
                  onClick={() => setRejectingHospitalId(null)}
                  className="w-1/2 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleVerifyHospital(rejectingHospitalId, 'REJECT', rejectionReason)}
                  disabled={!rejectionReason.trim()}
                  className="w-1/2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-50"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
