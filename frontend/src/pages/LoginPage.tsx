import React, { useState } from 'react';
import { Shield, Lock, Mail, ArrowRight, AlertCircle, KeyRound, HelpCircle, CheckCircle } from 'lucide-react';
import { api, setToken, setStoredUser } from '../services/api';
import { User } from '../types';

interface LoginPageProps {
  onLoginSuccess: (user: User) => void;
  onNavigate: (view: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, onNavigate }) => {
  const demoEnabled = import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Recovery modal state
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [recoverySecret, setRecoverySecret] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.login({ email, password });
      setToken(res.access_token);
      const userObj: User = {
        id: res.user_id,
        email: res.email,
        full_name: res.full_name,
        role: res.role,
        status: 'ACTIVE',
        profile: res.profile,
      };
      setStoredUser(userObj);
      onLoginSuccess(userObj);
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
  };

  const handlePasswordRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    setRecoveryMessage(null);
    try {
      const res = await api.recoverPassword({
        email: recoveryEmail,
        phone_number: recoveryPhone,
        recovery_secret: recoverySecret,
        new_password: newPassword,
      });
      setRecoveryMessage(res.message);
      setTimeout(() => {
        setShowRecoveryModal(false);
        setPassword(newPassword);
        setEmail(recoveryEmail);
      }, 2500);
    } catch (err: any) {
      setRecoveryError(err.message || 'Recovery failed. Verification details did not match.');
    }
  };

  return (
    <div className="max-w-xl mx-auto py-10 px-4">
      {/* Card */}
      <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-8 pt-8 pb-6 bg-gradient-to-br from-brand-900 via-brand-800 to-teal-800 text-white text-center">
          <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center mx-auto mb-3 text-teal-300">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-black">Sign In to AyuSetu</h2>
          <p className="text-xs text-slate-200 mt-1">One Patient. One Connected Medical History.</p>
        </div>

        {/* Quick Demo Credentials Banner */}
        {demoEnabled && <div className="bg-slate-50 border-b border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 text-center">
            Click any demo profile to auto-fill credentials:
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => handleQuickFill('ramesh.kumar@example.com', 'Patient@123456')}
              className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50/60 hover:bg-blue-100/80 text-blue-900 font-medium text-left transition-colors"
            >
              <div className="font-bold">👤 Patient</div>
              <div className="text-[10px] text-blue-700 truncate">ramesh.kumar@example.com</div>
            </button>

            <button
              type="button"
              onClick={() => handleQuickFill('dr.sharma@apollohyderabad.org', 'Doctor@123456')}
              className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100/80 text-emerald-900 font-medium text-left transition-colors"
            >
              <div className="font-bold">🩺 Doctor (Apollo)</div>
              <div className="text-[10px] text-emerald-700 truncate">dr.sharma@apollohyderabad.org</div>
            </button>

            <button
              type="button"
              onClick={() => handleQuickFill('admin@apollohyderabad.org', 'Apollo@123456')}
              className="px-2.5 py-1.5 rounded-lg border border-purple-200 bg-purple-50/60 hover:bg-purple-100/80 text-purple-900 font-medium text-left transition-colors"
            >
              <div className="font-bold">🏥 Hospital Admin</div>
              <div className="text-[10px] text-purple-700 truncate">admin@apollohyderabad.org</div>
            </button>

            <button
              type="button"
              onClick={() => handleQuickFill('admin@medivault.gov', 'Admin@123456')}
              className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50/60 hover:bg-rose-100/80 text-rose-900 font-medium text-left transition-colors"
            >
              <div className="font-bold">🛡️ System Admin</div>
              <div className="text-[10px] text-rose-700 truncate">admin@medivault.gov</div>
            </button>
          </div>
        </div>}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">Official / Registered Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-sm"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold uppercase text-slate-700">Password</label>
              <button
                type="button"
                onClick={() => setShowRecoveryModal(true)}
                className="text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline"
              >
                Forgot Password?
              </button>
            </div>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl font-bold text-white bg-gradient-to-r from-brand-600 to-teal-600 hover:from-brand-700 hover:to-teal-700 shadow-md shadow-brand-500/20 transition-all flex items-center justify-center space-x-2 disabled:opacity-60"
          >
            {loading ? (
              <span className="text-xs">Authenticating...</span>
            ) : (
              <>
                <span>Secure Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="text-center pt-2">
            <span className="text-xs text-slate-500">Don't have an account yet? </span>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="text-xs font-bold text-brand-600 hover:text-brand-800 hover:underline"
            >
              Create Account
            </button>
          </div>
        </form>
      </div>

      {/* Account Recovery Modal */}
      {showRecoveryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <HelpCircle className="w-5 h-5 text-brand-600" />
                <h3 className="font-bold text-slate-900 text-base">Patient Identity Recovery</h3>
              </div>
              <button
                onClick={() => setShowRecoveryModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500 mt-2 mb-4">
              Recover access using your verified registered mobile number and your security recovery answer.
            </p>

            {recoveryError && (
              <div className="mb-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {recoveryError}
              </div>
            )}

            {recoveryMessage && (
              <div className="mb-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center space-x-1.5">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>{recoveryMessage}</span>
              </div>
            )}

            <form onSubmit={handlePasswordRecovery} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Registered Email</label>
                <input
                  type="email"
                  required
                  placeholder="ramesh.kumar@example.com"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Verified Mobile Number</label>
                <input
                  type="tel"
                  required
                  placeholder="9876543210"
                  value={recoveryPhone}
                  onChange={(e) => setRecoveryPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Security Question Answer (e.g. Birth City)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. hyderabad"
                  value={recoverySecret}
                  onChange={(e) => setRecoverySecret(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">New Secure Password</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="pt-2 flex space-x-2">
                <button
                  type="button"
                  onClick={() => setShowRecoveryModal(false)}
                  className="w-1/2 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700"
                >
                  Verify & Reset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
