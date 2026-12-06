import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { CustomerAuth } from './components/CustomerAuth';
import { SuperAdminAuth } from './components/SuperAdminAuth';
import { CustomerDashboard } from './components/CustomerDashboard';
import { SuperAdminDashboard } from './components/SuperAdminDashboard';
import { MfaGate } from './components/TwoFactor';
import { AvenzaLoader } from './components/AvenzaLoader';
import { ConfirmRefresh, IdleWarning } from './components/ConfirmSignOut';
import { BusyOverlay } from './components/AvenzaLoader';
import { LOADER_MS } from './lib/hold';
import { REFRESH_FLAG, useRefreshGuard } from './lib/refresh';
import { NOTICE_KEY, clearActivity, markActive, useIdleLogout } from './lib/idle';

const toCustomer = (u: any) => ({
  id: u.id,
  email: u.email,
  fullName: u.user_metadata?.full_name || u.user_metadata?.name || 'AVENZA Customer',
  phone: u.user_metadata?.phone,
  state: u.user_metadata?.state || 'Lagos',
  accountTier: u.user_metadata?.account_tier || 'starter',
});

export const App: React.FC = () => {
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [adminSession, setAdminSession] = useState<any>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [refreshing] = useState<boolean>(() => { try { const r = sessionStorage.getItem(REFRESH_FLAG) === '1'; sessionStorage.removeItem(REFRESH_FLAG); return r; } catch { return false; } });
  const navigate = useNavigate();

  useEffect(() => {
    const restoreSession = async () => {
      const started = Date.now();
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && session.user) {
          if (session.user.email === 'super@avenzsubng.com') {
            const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
            if (aal && !(aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2')) {
              setAdminSession({ role: 'super_admin', email: session.user.email });
            }
          } else {
            setSessionUser(toCustomer(session.user));
          }
        }
      } catch {
        // Fallback to fresh session
      } finally {
        if (refreshing) await new Promise<void>((r) => setTimeout(r, Math.max(0, LOADER_MS - (Date.now() - started))));
        setIsInitializing(false);
      }
    };

    restoreSession();
  }, []);

  const handleCustomerAuthSuccess = async (user: any) => {
    if (user.email === 'super@avenzsubng.com') {
      await supabase.auth.signOut();
      navigate('/avenzascure-super-administrator');
      return;
    }
    markActive();
    try { sessionStorage.setItem('avenza_fresh_login', '1'); } catch { /* skeleton is optional */ }
    setSessionUser(toCustomer(user));
    navigate('/');
  };

  const handleAdminAuthSuccess = (admin: any) => {
    markActive();
    setAdminSession(admin);
    navigate('/avenzascure-super-administrator');
  };

  const handleCustomerSignOut = async () => {
    clearActivity();
    try { sessionStorage.setItem('avenza_no_auto', '1'); } catch { /* optional */ }
    await supabase.auth.signOut().catch(() => undefined);
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    setSessionUser(null);
    navigate('/login');
  };

  const handleAdminSignOut = async () => {
    clearActivity();
    try { sessionStorage.setItem('avenza_no_auto', '1'); } catch { /* optional */ }
    await supabase.auth.signOut({ scope: 'global' }).catch(() => undefined);
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    setAdminSession(null);
    navigate('/avenzascure-super-administrator');
  };

  const signedIn = Boolean(sessionUser || adminSession);
  const idle = useIdleLogout(signedIn, () => {
    try { sessionStorage.setItem(NOTICE_KEY, 'You were signed out after 30 minutes of inactivity.'); } catch { /* optional */ }
    if (adminSession) void handleAdminSignOut(); else void handleCustomerSignOut();
  });

  const guard = useRefreshGuard(signedIn);

  if (isInitializing) {
    if (refreshing) return <BusyOverlay message="Refreshing your dashboard" />;
    return (
      <div className="min-h-screen av-bg flex items-center justify-center">
        <AvenzaLoader size="lg" message="Starting AVENZA" />
      </div>
    );
  }

  return (
    <div className="min-h-screen av-bg text-slate-100 flex flex-col justify-center">
      {guard.asking && <ConfirmRefresh onCancel={guard.cancel} onConfirm={guard.reload} />}
      {signedIn && idle.secondsLeft !== null && (
        <IdleWarning seconds={idle.secondsLeft} onStay={idle.stay} onSignOut={() => (adminSession ? handleAdminSignOut() : handleCustomerSignOut())} />
      )}
      <Routes>
        {/* Dedicated Super Administrator Route */}
        <Route
          path="/avenzascure-super-administrator"
          element={
            adminSession ? (
              <SuperAdminDashboard
                adminSession={adminSession}
                onSignOut={handleAdminSignOut}
              />
            ) : (
              <div className="min-h-screen flex items-center justify-center p-4">
                <SuperAdminAuth onAdminAuthenticated={handleAdminAuthSuccess} />
              </div>
            )
          }
        />

        {/* Customer Root / Dashboard */}
        <Route
          path="/"
          element={
            sessionUser ? (
              <MfaGate onSignOut={handleCustomerSignOut}>
                <CustomerDashboard user={sessionUser} onSignOut={handleCustomerSignOut} />
              </MfaGate>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* Customer Login Route */}
        <Route
          path="/login"
          element={
            sessionUser ? (
              <Navigate to="/" replace />
            ) : (
              <div className="min-h-screen flex items-center justify-center p-4">
                <CustomerAuth
                  initialMode="signin"
                  onAuthSuccess={handleCustomerAuthSuccess}
                />
              </div>
            )
          }
        />

        {/* Customer Register Route */}
        <Route
          path="/register"
          element={
            sessionUser ? (
              <Navigate to="/" replace />
            ) : (
              <div className="min-h-screen flex items-center justify-center p-4">
                <CustomerAuth
                  initialMode="register"
                  onAuthSuccess={handleCustomerAuthSuccess}
                />
              </div>
            )
          }
        />

        {/* Customer Forgot Password Route */}
        <Route
          path="/forgot-password"
          element={
            <div className="min-h-screen flex items-center justify-center p-4">
              <CustomerAuth
                initialMode="forgot"
                onAuthSuccess={handleCustomerAuthSuccess}
              />
            </div>
          }
        />

        {/* Fallback route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
};

export default App;
