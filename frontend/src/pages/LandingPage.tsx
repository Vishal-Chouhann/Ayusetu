import React from 'react';
import { 
  Shield, AlertTriangle, FileText, HeartPulse, Sparkles, Lock, 
  ArrowRight, CheckCircle2, UserCheck, Stethoscope, Building2, Eye, ShieldAlert, Zap
} from 'lucide-react';

interface LandingPageProps {
  onQuickLogin: (role: string) => void;
  onNavigate: (view: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onQuickLogin, onNavigate }) => {
  const demoEnabled = import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';
  return (
    <div className="space-y-16 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl gradient-hero text-white p-8 sm:p-12 lg:p-16 shadow-2xl shadow-brand-900/30">
        <div className="relative z-10 max-w-3xl space-y-6">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-semibold text-teal-200">
            <Sparkles className="w-4 h-4 text-teal-300" />
            <span>Next-Generation Healthcare Innovation</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight">
            AyuSetu — One Patient. One Connected Medical History.
          </h1>

          <p className="text-base sm:text-lg text-slate-200 font-normal leading-relaxed">
            Empowering patients with permanent lifetime health records, and enabling authorized clinicians to access unified hospital histories — including instant, auditable <strong>Emergency Break-Glass Access</strong> during critical life-threatening moments.
          </p>

          <div className="flex flex-wrap gap-4 pt-4">
            <button
              onClick={() => onNavigate('login')}
              className="px-6 py-3.5 rounded-xl font-bold bg-white text-slate-900 hover:bg-slate-100 shadow-lg shadow-white/10 flex items-center space-x-2 transition-all"
            >
              <span>Explore Platform</span>
              <ArrowRight className="w-5 h-5 text-brand-600" />
            </button>
            {demoEnabled && <button
              onClick={() => onQuickLogin('PATIENT')}
              className="px-6 py-3.5 rounded-xl font-bold bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/40 text-teal-100 backdrop-blur-md transition-all flex items-center space-x-2"
            >
              <Zap className="w-5 h-5 text-teal-300" />
              <span>Quick Demo: Patient Portal</span>
            </button>}
          </div>
        </div>

        {/* Decorative background grid and circles */}
        <div className="absolute -right-24 -bottom-24 w-96 h-96 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />
        <div className="absolute right-12 top-12 w-64 h-64 rounded-full bg-brand-400/10 blur-2xl pointer-events-none" />
      </section>

      {/* Interactive Quick-Demo Access Panel */}
      {demoEnabled && <section className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <span className="text-xs font-bold uppercase tracking-widest text-brand-600 bg-brand-50 px-3 py-1 rounded-full border border-brand-100">
            Role-Based Interactive Personas
          </span>
          <h2 className="text-2xl font-black text-slate-900 mt-2">Instant Demo Quick-Sign-In</h2>
          <p className="text-sm text-slate-500 mt-1">
            Experience all user interfaces and permission tiers without needing to fill out registration forms.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Patient Card */}
          <div className="group rounded-2xl p-6 border border-blue-100 bg-blue-50/40 hover:bg-blue-50/80 transition-all hover:shadow-md flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center mb-4 shadow-sm group-hover:scale-105 transition-transform">
                <HeartPulse className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Patient Persona</h3>
              <p className="text-xs text-blue-900 font-semibold mt-0.5">Ramesh Kumar (MV-PAT-2026-104928)</p>
              <p className="text-xs text-slate-600 mt-2">
                View separated hospital vs personal records, QR Health Card, manage hospital consent grants, review emergency override history.
              </p>
            </div>
            <button
              onClick={() => onQuickLogin('PATIENT')}
              className="mt-6 w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors flex items-center justify-center space-x-1"
            >
              <span>Launch Patient Portal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Clinician Card */}
          <div className="group rounded-2xl p-6 border border-emerald-100 bg-emerald-50/40 hover:bg-emerald-50/80 transition-all hover:shadow-md flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center mb-4 shadow-sm group-hover:scale-105 transition-transform">
                <Stethoscope className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Clinician / Doctor</h3>
              <p className="text-xs text-emerald-900 font-semibold mt-0.5">Dr. Rajesh Sharma, MD (Apollo ER)</p>
              <p className="text-xs text-slate-600 mt-2">
                Patient lookup, normal consultation checks, <strong>Option B Break-Glass Emergency Access</strong>, drug interaction checker, and record upload.
              </p>
            </div>
            <button
              onClick={() => onQuickLogin('CLINICIAN')}
              className="mt-6 w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors flex items-center justify-center space-x-1"
            >
              <span>Launch Clinical Portal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Hospital Admin Card */}
          <div className="group rounded-2xl p-6 border border-purple-100 bg-purple-50/40 hover:bg-purple-50/80 transition-all hover:shadow-md flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-purple-600 text-white flex items-center justify-center mb-4 shadow-sm group-hover:scale-105 transition-transform">
                <Building2 className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Hospital Administrator</h3>
              <p className="text-xs text-purple-900 font-semibold mt-0.5">Apollo Health City (NIN-HYD-500096)</p>
              <p className="text-xs text-slate-600 mt-2">
                Manage doctor credentials, onboard authorized clinicians, review emergency access logs for the hospital facility.
              </p>
            </div>
            <button
              onClick={() => onQuickLogin('HOSPITAL_ADMIN')}
              className="mt-6 w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors flex items-center justify-center space-x-1"
            >
              <span>Launch Hospital Portal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* System Admin Card */}
          <div className="group rounded-2xl p-6 border border-rose-100 bg-rose-50/40 hover:bg-rose-50/80 transition-all hover:shadow-md flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-rose-600 text-white flex items-center justify-center mb-4 shadow-sm group-hover:scale-105 transition-transform">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Platform Administrator</h3>
              <p className="text-xs text-rose-900 font-semibold mt-0.5">Platform Chief Admin (medivault.gov)</p>
              <p className="text-xs text-slate-600 mt-2">
                Verify hospital NIN applications, audit emergency break-glass sessions within 24h, inspect tamper-resistant audit trails.
              </p>
            </div>
            <button
              onClick={() => onQuickLogin('SYSTEM_ADMIN')}
              className="mt-6 w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors flex items-center justify-center space-x-1"
            >
              <span>Launch Admin Console</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>}

      {/* Core Architectural Innovations */}
      <section className="space-y-8">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Built For Trust, Privacy & Critical Care</h2>
          <p className="text-slate-600 text-sm mt-2">
            Engineered from first principles with dual-source separation, strict authorization, and verifiable clinical decision support.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Feature 1 */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Option B: Emergency Break-Glass Access</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              When an unconscious trauma patient arrives at the ER and cannot provide consent, authorized clinicians can initiate an immediate, time-limited 30-minute session with mandatory clinical justification, granting read-only access to hospital medical history.
            </p>
            <div className="pt-2 text-xs font-semibold text-amber-800 flex items-center space-x-1">
              <CheckCircle2 className="w-4 h-4 text-amber-600" />
              <span>Flagged for retrospective 24h audit review</span>
            </div>
          </div>

          {/* Feature 2 */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
              <Lock className="w-5 h-5 text-teal-600" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Dual-Source Record Separation</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Maintains strict separation between verified hospital-uploaded records and patient-uploaded personal files. Hospitals cannot view patient personal documents by default, and cannot mutate other hospitals' historical records.
            </p>
            <div className="pt-2 text-xs font-semibold text-teal-800 flex items-center space-x-1">
              <CheckCircle2 className="w-4 h-4 text-teal-600" />
              <span>Attributable amendments for corrections</span>
            </div>
          </div>

          {/* Feature 3 */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="w-10 h-10 rounded-xl bg-brand-100 text-brand-800 flex items-center justify-center font-bold">
              <Sparkles className="w-5 h-5 text-brand-600" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">AI Report Extraction & Telugu Explanations</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Automatic OCR extraction of diagnoses, medications, allergies, and lab results with clear provenance tagging. Includes bilingual terminology explanations in simple English and Telugu (తెలుగు) with drug interaction warnings.
            </p>
            <div className="pt-2 text-xs font-semibold text-brand-800 flex items-center space-x-1">
              <CheckCircle2 className="w-4 h-4 text-brand-600" />
              <span>Allergy cross-reaction & duplicate detection</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
