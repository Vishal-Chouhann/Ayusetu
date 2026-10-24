import React from 'react';
import { LogOut, Home } from 'lucide-react';
import { User as UserType } from '../types';

interface NavbarProps {
  user: UserType | null;
  onLogout: () => void;
  onNavigate: (view: string) => void;
  activeView: string;
}

// AyuSetu wordmark SVG logo
const AyuSetuLogo: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" className={className} fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="AyuSetu logo">
    {/* Bridge arch */}
    <path d="M4 28 Q20 10 36 28" stroke="#0d9488" strokeWidth="3" strokeLinecap="round" fill="none"/>
    {/* Bridge pillars */}
    <line x1="13" y1="28" x2="13" y2="34" stroke="#0d9488" strokeWidth="2.5" strokeLinecap="round"/>
    <line x1="27" y1="28" x2="27" y2="34" stroke="#0d9488" strokeWidth="2.5" strokeLinecap="round"/>
    {/* Medical cross at apex */}
    <rect x="18" y="12" width="4" height="10" rx="1" fill="#1e3a5f"/>
    <rect x="15" y="15" width="10" height="4" rx="1" fill="#1e3a5f"/>
    {/* Base line */}
    <line x1="4" y1="34" x2="36" y2="34" stroke="#0d9488" strokeWidth="2.5" strokeLinecap="round"/>
  </svg>
);

export const Navbar: React.FC<NavbarProps> = ({ user, onLogout, onNavigate, activeView }) => {
  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Platform Name */}
          <button
            className="flex items-center space-x-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-lg"
            onClick={() => onNavigate('home')}
            aria-label="AyuSetu — go to homepage"
          >
            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-md shadow-teal-500/20 group-hover:scale-105 transition-transform border border-teal-100">
              <AyuSetuLogo className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xl font-black tracking-tight text-slate-900">
                  Ayu<span className="text-teal-600">Setu</span>
                </span>
                <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 border border-teal-200 hidden sm:inline">
                  Health Bridge
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium hidden sm:block">One Patient. One Connected Medical History.</p>
            </div>
          </button>

          {/* Navigation Links for Authenticated Users */}
          {user ? (
            <div className="flex items-center space-x-4">
              <div className="hidden md:flex items-center space-x-1">
                {/* Home button always visible for authenticated users */}
                <button
                  onClick={() => onNavigate('home')}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center space-x-1 ${
                    activeView === 'home' ? 'bg-teal-50 text-teal-700 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                  title="Home"
                >
                  <Home className="w-4 h-4" />
                  <span className="hidden lg:inline">Home</span>
                </button>

                {user.role === 'PATIENT' && (
                  <>
                    <button
                      onClick={() => onNavigate('patient-dashboard')}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        activeView === 'patient-dashboard' ? 'bg-teal-50 text-teal-700 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      My Health Vault
                    </button>
                    <button
                      onClick={() => onNavigate('patient-grants')}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        activeView === 'patient-grants' ? 'bg-teal-50 text-teal-700 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      Consent &amp; Access
                    </button>
                  </>
                )}

                {(user.role === 'CLINICIAN' || user.role === 'HOSPITAL_ADMIN') && (
                  <>
                    <button
                      onClick={() => onNavigate('hospital-dashboard')}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        activeView === 'hospital-dashboard' ? 'bg-teal-50 text-teal-700 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      Clinical Portal
                    </button>
                    {user.role === 'HOSPITAL_ADMIN' && (
                      <button
                        onClick={() => onNavigate('hospital-clinicians')}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                          activeView === 'hospital-clinicians' ? 'bg-teal-50 text-teal-700 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                        }`}
                      >
                        Clinician Staff
                      </button>
                    )}
                  </>
                )}

                {user.role === 'SYSTEM_ADMIN' && (
                  <button
                    onClick={() => onNavigate('admin-dashboard')}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      activeView === 'admin-dashboard' ? 'bg-teal-50 text-teal-700 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    Admin Console
                  </button>
                )}
              </div>

              {/* Role Badge and User info */}
              <div className="flex items-center space-x-3 pl-3 border-l border-slate-200">
                <div className="text-right hidden sm:block">
                  <div className="text-xs font-bold text-slate-800">{user.full_name}</div>
                  <div className="flex items-center justify-end space-x-1">
                    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                      user.role === 'PATIENT' ? 'bg-blue-100 text-blue-800' :
                      user.role === 'CLINICIAN' ? 'bg-emerald-100 text-emerald-800' :
                      user.role === 'HOSPITAL_ADMIN' ? 'bg-purple-100 text-purple-800' :
                      'bg-rose-100 text-rose-800'
                    }`}>
                      {user.role === 'PATIENT' ? 'Patient' :
                       user.role === 'CLINICIAN' ? 'Doctor / Clinician' :
                       user.role === 'HOSPITAL_ADMIN' ? 'Hospital Admin' : 'System Admin'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={onLogout}
                  title="Sign Out"
                  className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors flex items-center space-x-1"
                >
                  <LogOut className="w-5 h-5" />
                  <span className="hidden sm:inline text-xs font-semibold">Sign Out</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center space-x-3">
              <button
                onClick={() => onNavigate('home')}
                className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-lg transition-colors flex items-center space-x-1"
              >
                <Home className="w-4 h-4" />
                <span className="hidden sm:inline">Home</span>
              </button>
              <button
                onClick={() => onNavigate('login')}
                className="px-4 py-2 text-sm font-semibold text-teal-700 hover:text-teal-800 hover:bg-teal-50 rounded-lg transition-colors"
              >
                Sign In
              </button>
              <button
                onClick={() => onNavigate('register')}
                className="px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-slate-800 to-teal-700 hover:from-slate-900 hover:to-teal-800 rounded-lg shadow-sm transition-all hover:shadow"
              >
                Register
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
