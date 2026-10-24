import React, { useState } from 'react';
import { Shield, Building2, User, CheckCircle, AlertCircle, ArrowRight, Lock, KeyRound } from 'lucide-react';
import { api, setToken, setStoredUser } from '../services/api';
import { User as UserType } from '../types';

interface RegisterPageProps {
  onRegisterSuccess: (user: UserType) => void;
  onNavigate: (view: string) => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({ onRegisterSuccess, onNavigate }) => {
  const [activeTab, setActiveTab] = useState<'PATIENT' | 'HOSPITAL'>('PATIENT');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hospitalSuccess, setHospitalSuccess] = useState<string | null>(null);

  // Patient Fields
  const [patientData, setPatientData] = useState({
    full_name: '',
    email: '',
    password: '',
    phone_number: '',
    date_of_birth: '1995-01-01',
    gender: 'MALE',
    blood_group: 'O+',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    emergency_contact_relation: '',
    recovery_secret: '',
  });

  // Hospital Fields
  const [hospitalData, setHospitalData] = useState({
    name: '',
    nin: '',
    address: '',
    city: 'Hyderabad',
    state: 'Telangana',
    pincode: '500001',
    official_email: '',
    official_phone: '',
    admin_full_name: '',
    admin_password: '',
  });

  const handlePatientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.registerPatient(patientData);
      setToken(res.access_token);
      const userObj: UserType = {
        id: res.user_id,
        email: res.email,
        full_name: res.full_name,
        role: res.role,
        status: 'ACTIVE',
        profile: res.profile,
      };
      setStoredUser(userObj);
      onRegisterSuccess(userObj);
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleHospitalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setHospitalSuccess(null);
    setLoading(true);

    try {
      const res = await api.registerHospital(hospitalData);
      setHospitalSuccess(res.message);
    } catch (err: any) {
      setError(err.message || 'Hospital registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-8 pt-8 pb-6 bg-gradient-to-br from-brand-900 via-brand-800 to-teal-800 text-white text-center">
          <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center mx-auto mb-3 text-teal-300">
            <Shield className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-black">Register on MediVault</h2>
          <p className="text-xs text-slate-200 mt-1">Unified Health Records & Emergency Platform</p>

          {/* Registration Track Tabs */}
          <div className="flex bg-black/20 p-1 rounded-xl max-w-sm mx-auto mt-6">
            <button
              type="button"
              onClick={() => { setActiveTab('PATIENT'); setError(null); }}
              className={`w-1/2 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center space-x-1.5 ${
                activeTab === 'PATIENT' ? 'bg-white text-slate-900 shadow-sm' : 'text-white/80 hover:text-white'
              }`}
            >
              <User className="w-4 h-4" />
              <span>Patient Account</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('HOSPITAL'); setError(null); }}
              className={`w-1/2 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center space-x-1.5 ${
                activeTab === 'HOSPITAL' ? 'bg-white text-slate-900 shadow-sm' : 'text-white/80 hover:text-white'
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>Hospital Facility</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-8 mt-6 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {hospitalSuccess && (
          <div className="mx-8 mt-6 p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-base text-emerald-950">Registration Submitted!</h3>
            <p className="text-xs leading-relaxed text-emerald-800">
              {hospitalSuccess}
            </p>
            <button
              onClick={() => onNavigate('login')}
              className="mt-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700"
            >
              Return to Login
            </button>
          </div>
        )}

        {/* Patient Registration Form */}
        {activeTab === 'PATIENT' && (
          <form onSubmit={handlePatientSubmit} className="p-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Full Legal Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={patientData.full_name}
                  onChange={(e) => setPatientData({ ...patientData, full_name: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={patientData.email}
                  onChange={(e) => setPatientData({ ...patientData, email: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Secure Password *</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={patientData.password}
                  onChange={(e) => setPatientData({ ...patientData, password: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Verified Mobile Number *</label>
                <input
                  type="tel"
                  required
                  placeholder="9876543210"
                  value={patientData.phone_number}
                  onChange={(e) => setPatientData({ ...patientData, phone_number: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Date of Birth *</label>
                <input
                  type="date"
                  required
                  value={patientData.date_of_birth}
                  onChange={(e) => setPatientData({ ...patientData, date_of_birth: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Gender *</label>
                <select
                  value={patientData.gender}
                  onChange={(e) => setPatientData({ ...patientData, gender: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 bg-white"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Blood Group</label>
                <select
                  value={patientData.blood_group}
                  onChange={(e) => setPatientData({ ...patientData, blood_group: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 bg-white"
                >
                  <option value="A+">A+</option>
                  <option value="O+">O+</option>
                  <option value="B+">B+</option>
                  <option value="AB+">AB+</option>
                  <option value="A-">A-</option>
                  <option value="O-">O-</option>
                  <option value="B-">B-</option>
                  <option value="AB-">AB-</option>
                  <option value="UNKNOWN">Unknown</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Security Question Answer (Birth City) *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. hyderabad (for account recovery)"
                  value={patientData.recovery_secret}
                  onChange={(e) => setPatientData({ ...patientData, recovery_secret: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Emergency Contact</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <input
                    type="text"
                    placeholder="Contact Person Name"
                    value={patientData.emergency_contact_name}
                    onChange={(e) => setPatientData({ ...patientData, emergency_contact_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <input
                    type="tel"
                    placeholder="Contact Phone Number"
                    value={patientData.emergency_contact_phone}
                    onChange={(e) => setPatientData({ ...patientData, emergency_contact_phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <input
                    type="text"
                    placeholder="Relation (e.g. Spouse, Parent)"
                    value={patientData.emergency_contact_relation}
                    onChange={(e) => setPatientData({ ...patientData, emergency_contact_relation: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-4 py-3 px-4 rounded-xl font-bold text-white bg-gradient-to-r from-brand-600 to-teal-600 hover:from-brand-700 hover:to-teal-700 shadow-md transition-all flex items-center justify-center space-x-2"
            >
              {loading ? <span>Generating Patient Health ID...</span> : <span>Complete Registration & Generate Health ID</span>}
            </button>
          </form>
        )}

        {/* Hospital Registration Form */}
        {activeTab === 'HOSPITAL' && !hospitalSuccess && (
          <form onSubmit={handleHospitalSubmit} className="p-8 space-y-4">
            <div className="p-3 bg-purple-50 rounded-xl border border-purple-200 text-xs text-purple-900">
              <strong>Notice:</strong> Newly registered health facilities require verification of their National Identification Number (NIN) by the platform administrator before activation.
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700 block mb-1">Health Facility / Hospital Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sunrise Specialty Care Hospital"
                  value={hospitalData.name}
                  onChange={(e) => setHospitalData({ ...hospitalData, name: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">National Identification Number (NIN) *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. NIN-SUN-500072"
                  value={hospitalData.nin}
                  onChange={(e) => setHospitalData({ ...hospitalData, nin: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm uppercase font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Official Facility Phone *</label>
                <input
                  type="tel"
                  required
                  placeholder="040-12345678"
                  value={hospitalData.official_phone}
                  onChange={(e) => setHospitalData({ ...hospitalData, official_phone: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700 block mb-1">Official Physical Address *</label>
                <input
                  type="text"
                  required
                  placeholder="Plot No 42, Health City Road, Jubilee Hills"
                  value={hospitalData.address}
                  onChange={(e) => setHospitalData({ ...hospitalData, address: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={hospitalData.city}
                  onChange={(e) => setHospitalData({ ...hospitalData, city: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">State & Pincode *</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={hospitalData.state}
                    onChange={(e) => setHospitalData({ ...hospitalData, state: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={hospitalData.pincode}
                    onChange={(e) => setHospitalData({ ...hospitalData, pincode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Hospital Administrator Credentials</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Admin Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Dr. K. Srinivas"
                    value={hospitalData.admin_full_name}
                    onChange={(e) => setHospitalData({ ...hospitalData, admin_full_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Official Hospital Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="admin@hospital.org"
                    value={hospitalData.official_email}
                    onChange={(e) => setHospitalData({ ...hospitalData, official_email: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Admin Password *</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••••••"
                    value={hospitalData.admin_password}
                    onChange={(e) => setHospitalData({ ...hospitalData, admin_password: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-4 py-3 px-4 rounded-xl font-bold text-white bg-gradient-to-r from-purple-600 to-brand-700 hover:from-purple-700 hover:to-brand-800 shadow-md transition-all flex items-center justify-center space-x-2"
            >
              {loading ? <span>Submitting Application...</span> : <span>Submit Health Facility Registration</span>}
            </button>
          </form>
        )}

        <div className="p-4 bg-slate-50 border-t border-slate-200 text-center text-xs text-slate-500">
          Already registered?{' '}
          <button
            onClick={() => onNavigate('login')}
            className="font-bold text-brand-600 hover:underline"
          >
            Sign In Here
          </button>
        </div>
      </div>
    </div>
  );
};
