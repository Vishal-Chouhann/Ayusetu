import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { PatientDashboard } from './pages/PatientDashboard';
import { HospitalDashboard } from './pages/HospitalDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { TerminologyExplainerModal } from './components/TerminologyExplainerModal';
import { User } from './types';
import { getStoredUser, clearToken, api, setToken, setStoredUser } from './services/api';

// ---------------------------------------------------------------------------
// Hash-based routing helpers
// ---------------------------------------------------------------------------
const VALID_PUBLIC_VIEWS = new Set(['home', 'login', 'register']);

function getHashView(): string {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return hash || 'home';
}

function pushHashView(view: string) {
  const newHash = `#/${view}`;
  if (window.location.hash !== newHash) {
    window.history.pushState({ view }, '', newHash);
  }
}

// Session-expiry sentinel
const SESSION_EXPIRY_KEY = 'ayusetu_session_expiry';

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [activeView, setActiveView] = useState<string>(getHashView);
  const [explainerOpen, setExplainerOpen] = useState(false);
  const [explainerTerm, setExplainerTerm] = useState('hypertension');
  const [sessionExpiredMsg, setSessionExpiredMsg] = useState<string | null>(null);

  // -------------------------------------------------------------------
  // Resolve the correct view for a given user role
  // -------------------------------------------------------------------
  const defaultViewForRole = (role: string): string => {
    if (role === 'PATIENT') return 'patient-dashboard';
    if (role === 'CLINICIAN' || role === 'HOSPITAL_ADMIN') return 'hospital-dashboard';
    if (role === 'SYSTEM_ADMIN') return 'admin-dashboard';
    return 'home';
  };

  // -------------------------------------------------------------------
  // Navigate imperatively (updates hash + state)
  // -------------------------------------------------------------------
  const navigateTo = useCallback((view: string) => {
    setActiveView(view);
    pushHashView(view);
    setSessionExpiredMsg(null);
  }, []);

  // -------------------------------------------------------------------
  // On mount: restore session and sync with current URL hash
  // -------------------------------------------------------------------
  useEffect(() => {
    const savedUser = getStoredUser();
    const hashView = getHashView();

    if (savedUser) {
      setUser(savedUser);
      // If the hash points to a protected view appropriate for this user, honour it.
      // Otherwise send them to their default dashboard.
      const roleDefault = defaultViewForRole(savedUser.role);
      const isPublic = VALID_PUBLIC_VIEWS.has(hashView);
      const targetView = isPublic ? roleDefault : (hashView || roleDefault);
      setActiveView(targetView);
      pushHashView(targetView);
    } else {
      // Not logged in — only allow public views
      const targetView = VALID_PUBLIC_VIEWS.has(hashView) ? hashView : 'home';
      setActiveView(targetView);
      pushHashView(targetView);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // -------------------------------------------------------------------
  // Sync state when user navigates with browser Back / Forward buttons
  // -------------------------------------------------------------------
  useEffect(() => {
    const handlePopState = () => {
      const view = getHashView();
      const currentUser = getStoredUser();

      if (!currentUser && !VALID_PUBLIC_VIEWS.has(view)) {
        // Unauthenticated user trying to navigate to a protected route
        setActiveView('home');
        pushHashView('home');
        setSessionExpiredMsg('Please sign in to access that page.');
        return;
      }
      setActiveView(view || 'home');
      setSessionExpiredMsg(null);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // -------------------------------------------------------------------
  // Logout: clear auth state, purge sensitive data, go to home
  // -------------------------------------------------------------------
  const handleLogout = useCallback(() => {
    clearToken();
    localStorage.removeItem(SESSION_EXPIRY_KEY);
    setUser(null);
    setSessionExpiredMsg(null);
    // Replace history entry so Back doesn't return to a protected page
    window.history.replaceState({ view: 'home' }, '', '#/home');
    setActiveView('home');
  }, []);

  // -------------------------------------------------------------------
  // Login success handler
  // -------------------------------------------------------------------
  const handleLoginSuccess = useCallback((loggedInUser: User) => {
    setUser(loggedInUser);
    setSessionExpiredMsg(null);
    const view = defaultViewForRole(loggedInUser.role);
    navigateTo(view);
  }, [navigateTo]);

  // -------------------------------------------------------------------
  // Quick-login for demos (clears any prior session first)
  // -------------------------------------------------------------------
  const handleQuickLogin = async (role: string) => {
    if (import.meta.env.VITE_ENABLE_DEMO_LOGIN !== 'true') return;
    // Clear any prior session
    clearToken();
    setUser(null);

    const credentials: Record<string, { email: string; password: string }> = {
      PATIENT:       { email: 'ramesh.kumar@example.com',      password: 'Patient@123456' },
      CLINICIAN:     { email: 'dr.sharma@apollohyderabad.org', password: 'Doctor@123456' },
      HOSPITAL_ADMIN:{ email: 'admin@apollohyderabad.org',     password: 'Apollo@123456' },
      SYSTEM_ADMIN:  { email: 'admin@ayusetu.gov',             password: 'Admin@123456' },
    };

    const creds = credentials[role];
    if (!creds) { alert('Unknown demo role'); return; }

    try {
      const res = await api.login(creds);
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
      handleLoginSuccess(userObj);
    } catch (err: any) {
      alert(err.message || 'Quick login failed. Is the server running?');
    }
  };

  const handleOpenExplainer = (term?: string) => {
    if (term) setExplainerTerm(term);
    setExplainerOpen(true);
  };

  // -------------------------------------------------------------------
  // Route guard: decide what to render for activeView
  // -------------------------------------------------------------------
  const isAuthenticated = !!user;
  const canViewPatientDash   = isAuthenticated && user?.role === 'PATIENT';
  const canViewHospitalDash  = isAuthenticated && (user?.role === 'CLINICIAN' || user?.role === 'HOSPITAL_ADMIN');
  const canViewAdminDash     = isAuthenticated && user?.role === 'SYSTEM_ADMIN';

  // -------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      <Navbar
        user={user}
        onLogout={handleLogout}
        onNavigate={navigateTo}
        activeView={activeView}
      />

      {/* Session-expired / access-denied banner */}
      {sessionExpiredMsg && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-800 text-sm font-medium px-4 py-2 text-center flex items-center justify-center space-x-2">
          <span>⚠️ {sessionExpiredMsg}</span>
          <button
            className="ml-2 text-amber-600 underline font-bold"
            onClick={() => setSessionExpiredMsg(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeView === 'home' && (
          <LandingPage
            onQuickLogin={handleQuickLogin}
            onNavigate={navigateTo}
          />
        )}

        {activeView === 'login' && (
          <LoginPage
            onLoginSuccess={handleLoginSuccess}
            onNavigate={navigateTo}
          />
        )}

        {activeView === 'register' && (
          <RegisterPage
            onRegisterSuccess={handleLoginSuccess}
            onNavigate={navigateTo}
          />
        )}

        {(activeView === 'patient-dashboard' || activeView === 'patient-grants') && canViewPatientDash && (
          <PatientDashboard onOpenExplainer={handleOpenExplainer} />
        )}
        {(activeView === 'patient-dashboard' || activeView === 'patient-grants') && !canViewPatientDash && (
          <AccessDenied onNavigate={navigateTo} isAuthenticated={isAuthenticated} />
        )}

        {(activeView === 'hospital-dashboard' || activeView === 'hospital-clinicians') && canViewHospitalDash && (
          <HospitalDashboard user={user!} onOpenExplainer={handleOpenExplainer} />
        )}
        {(activeView === 'hospital-dashboard' || activeView === 'hospital-clinicians') && !canViewHospitalDash && (
          <AccessDenied onNavigate={navigateTo} isAuthenticated={isAuthenticated} />
        )}

        {activeView === 'admin-dashboard' && canViewAdminDash && (
          <AdminDashboard />
        )}
        {activeView === 'admin-dashboard' && !canViewAdminDash && (
          <AccessDenied onNavigate={navigateTo} isAuthenticated={isAuthenticated} />
        )}
      </main>

      {/* Global Medical Terminology Explainer Modal */}
      <TerminologyExplainerModal
        isOpen={explainerOpen}
        onClose={() => setExplainerOpen(false)}
        initialTerm={explainerTerm}
      />

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <span className="font-black text-slate-800">AyuSetu</span>
            <span className="text-slate-300">—</span>
            <span className="text-slate-500 italic">One Patient. One Connected Medical History.</span>
          </div>
          <div className="text-slate-400">
            Prototype with dual-source record separation, Option B break-glass access &amp; AI clinical summaries.
            <span className="ml-2 text-teal-600 font-medium">For demonstration only.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Access Denied component
// ---------------------------------------------------------------------------
const AccessDenied: React.FC<{ onNavigate: (v: string) => void; isAuthenticated: boolean }> = ({
  onNavigate,
  isAuthenticated,
}) => (
  <div className="flex flex-col items-center justify-center py-24 space-y-6 text-center">
    <div className="w-16 h-16 rounded-full bg-rose-100 flex items-center justify-center">
      <span className="text-3xl">🔒</span>
    </div>
    <div>
      <h2 className="text-2xl font-black text-slate-900">Access Denied</h2>
      <p className="text-slate-500 mt-2 text-sm max-w-sm">
        {isAuthenticated
          ? 'You do not have permission to view this page.'
          : 'You must be signed in to access this page.'}
      </p>
    </div>
    <div className="flex items-center space-x-3">
      <button
        onClick={() => onNavigate('home')}
        className="px-5 py-2.5 rounded-xl bg-teal-600 text-white font-bold hover:bg-teal-700 transition-colors"
      >
        Go to Home
      </button>
      {!isAuthenticated && (
        <button
          onClick={() => onNavigate('login')}
          className="px-5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Sign In
        </button>
      )}
    </div>
  </div>
);
