import { useState, useEffect } from 'react';
import type { User } from '@supabase/supabase-js';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { supabase, isAuthorizedSuperAdmin } from './lib/supabase';
import { AuthService } from './lib/auth-service';
import { AvenzaLoader } from './components/AvenzaLoader';
import type { LoadingStage } from './components/AvenzaLoader';
import { CustomerAuth } from './components/CustomerAuth';
import { SuperAdminAuth } from './components/SuperAdminAuth';
import { LogOut, ShieldAlert, UserCheck, ShieldCheck } from 'lucide-react';

export function App() {
  const navigate = useNavigate();
  const location = useLocation();

  const [loading, setLoading] = useState<boolean>(true);
  const [stage, setStage] = useState<LoadingStage>('initializing');
  const [progress, setProgress] = useState<number>(20);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isSuperAdminVerified, setIsSuperAdminVerified] = useState<boolean>(false);

  useEffect(() => {
    let active = true;

    async function initializeSession() {
      try {
        setStage('checking_network');
        setProgress(45);

        if (!navigator.onLine) {
          setStage('offline');
          return;
        }

        setStage('restoring_session');
        setProgress(75);

        const { data } = await supabase.auth.getSession();

        if (active && data.session?.user) {
          setCurrentUser(data.session.user);
          if (isAuthorizedSuperAdmin(data.session.user)) {
            const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
            if (aal?.currentLevel === 'aal2') {
              setIsSuperAdminVerified(true);
            }
          }
        }

        if (active) {
          setStage('ready');
          setProgress(100);
          setTimeout(() => {
            if (active) setLoading(false);
          }, 300);
        }
      } catch (err) {
        console.error('Session initialization error:', err);
        if (active) setLoading(false);
      }
    }

    initializeSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setCurrentUser(session?.user ?? null);
      if (!session?.user) {
        setIsSuperAdminVerified(false);
      }
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    await AuthService.signOut();
    setCurrentUser(null);
    setIsSuperAdminVerified(false);
    navigate('/');
  };

  if (loading) {
    return (
      <AvenzaLoader
        stage={stage}
        progressPercent={progress}
        onRetry={() => window.location.reload()}
      />
    );
  }

  const isAdminRoute = location.pathname.startsWith('/avenzascure-super-administrator');

  return (
    <div className="min-h-screen bg-avenza-navy-950 text-avenza-silver-light flex flex-col selection:bg-avenza-blue selection:text-white">
      {/* Background ambient lighting */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-avenza-blue/15 rounded-full blur-[100px]" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-avenza-cyan/10 rounded-full blur-[100px]" />
      </div>

      {/* Authenticated Global Status Header */}
      {currentUser && (
        <header className="glass-panel sticky top-0 z-30 px-4 sm:px-6 py-2.5 flex items-center justify-between border-b border-avenza-silver/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-avenza-navy-900 p-1 border border-avenza-silver/15 flex items-center justify-center">
              <img src="/avenza.png" alt="AVENZA" className="max-w-full max-h-full object-contain" />
            </div>
            <div>
              <h1 className="text-xs font-bold text-white tracking-wide">AVENZA</h1>
              <p className="text-[9px] text-avenza-cyan font-medium uppercase tracking-wider">
                {isAdminRoute ? 'Super Administrator' : 'Customer Account'}
              </p>
            </div>
          </div>

          <button
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 text-xs font-semibold transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </header>
      )}

      {/* Main Routed Area */}
      <main className="flex-1 w-full max-w-4xl mx-auto p-4 sm:p-6 flex flex-col justify-center relative z-10">
        <Routes>
          {/* Super Administrator Route */}
          <Route
            path="/avenzascure-super-administrator"
            element={
              currentUser && isAuthorizedSuperAdmin(currentUser) && isSuperAdminVerified ? (
                <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-amber-500/30 shadow-3d-card my-auto">
                  <div className="flex items-center gap-3.5 pb-4 mb-4 border-b border-avenza-silver/10">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                      <ShieldAlert className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-white">Super Administrator Session Active</h2>
                      <p className="text-xs text-amber-400">
                        {currentUser.email} • 2FA Assurance Level 2 (AAL2) Verified
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-avenza-silver-dim leading-relaxed">
                    Super Administrator authentication and 2FA challenge verified. Awaiting dashboard expansion directive.
                  </p>
                </div>
              ) : (
                <SuperAdminAuth
                  onAdminVerified={() => {
                    setIsSuperAdminVerified(true);
                  }}
                />
              )
            }
          />

          {/* Customer Authentication & Protected Entry */}
          <Route
            path="/"
            element={
              currentUser ? (
                <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-avenza-silver/15 shadow-3d-card my-auto space-y-4">
                  <div className="flex items-center gap-3.5 pb-4 border-b border-avenza-silver/10">
                    <div className="w-12 h-12 rounded-2xl bg-avenza-blue/20 border border-avenza-cyan/30 flex items-center justify-center text-avenza-cyan">
                      <UserCheck className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-white">
                        Welcome, {String(currentUser.user_metadata?.first_name || currentUser.email)}
                      </h2>
                      <p className="text-xs text-avenza-silver-dim">{currentUser.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-emerald-400">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Customer Authentication & Session Verified</span>
                  </div>
                </div>
              ) : (
                <CustomerAuth onAuthSuccess={(user) => setCurrentUser(user as User)} />
              )
            }
          />

          <Route
            path="/login"
            element={currentUser ? <Navigate to="/" replace /> : <CustomerAuth initialMode="login" onAuthSuccess={(user) => setCurrentUser(user as User)} />}
          />
          <Route
            path="/register"
            element={currentUser ? <Navigate to="/" replace /> : <CustomerAuth initialMode="register" onAuthSuccess={(user) => setCurrentUser(user as User)} />}
          />
          <Route
            path="/forgot-password"
            element={currentUser ? <Navigate to="/" replace /> : <CustomerAuth initialMode="forgot_password" onAuthSuccess={(user) => setCurrentUser(user as User)} />}
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
export default App;
