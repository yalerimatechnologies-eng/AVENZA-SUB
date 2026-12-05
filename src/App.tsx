import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { CustomerAuth } from './components/CustomerAuth';
import { SuperAdminAuth } from './components/SuperAdminAuth';
import { CustomerDashboard } from './components/CustomerDashboard';
import { SuperAdminDashboard } from './components/SuperAdminDashboard';
import { AvenzaLoader } from './components/AvenzaLoader';

export const App: React.FC = () => {
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [adminSession, setAdminSession] = useState<any>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const navigate = useNavigate();

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && session.user) {
          if (session.user.email === 'super@avenzsubng.com') {
            const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
            if (aal && !(aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2')) {
              setAdminSession({ role: 'super_admin', email: session.user.email });
            }
          } else {
            setSessionUser({
              id: session.user.id,
              email: session.user.email,
              fullName: session.user.user_metadata?.full_name || 'AVENZA Customer',
              phone: session.user.user_metadata?.phone,
              state: session.user.user_metadata?.state || 'Lagos',
              accountTier: session.user.user_metadata?.account_tier || 'starter',
              walletBalance: 0.00,
            });
          }
        }
      } catch {
        // Fallback to fresh session
      } finally {
        setIsInitializing(false);
      }
    };

    restoreSession();
  }, []);

  const handleCustomerAuthSuccess = (user: any) => {
    setSessionUser(user);
    navigate('/');
  };

  const handleAdminAuthSuccess = (admin: any) => {
    setAdminSession(admin);
    navigate('/avenzascure-super-administrator');
  };

  const handleCustomerSignOut = async () => {
    await supabase.auth.signOut();
    setSessionUser(null);
    navigate('/login');
  };

  const handleAdminSignOut = async () => {
    await supabase.auth.signOut();
    setAdminSession(null);
    navigate('/avenzascure-super-administrator');
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center">
        <AvenzaLoader size="lg" message="Initializing AVENZA Security Gateway..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col justify-center">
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
              <CustomerDashboard
                user={sessionUser}
                onSignOut={handleCustomerSignOut}
              />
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
