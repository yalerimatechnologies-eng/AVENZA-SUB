import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Activity,
  Layers,
  FileText,
  LogOut,
  Fingerprint,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import type { BiometricAvailability } from '../types/biometrics';
import {
  checkBiometricAvailability,
  enrollBiometricCredential,
  revokeBiometricCredential
} from '../lib/biometrics';

interface SuperAdminDashboardProps {
  adminSession: unknown;
  onSignOut: () => void;
}

type AdminSection = 'overview' | 'services' | 'audit' | 'security';

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({ onSignOut }) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [bioState, setBioState] = useState<BiometricAvailability>({
    isSupported: false,
    hasPlatformAuthenticator: false,
    isEnrolled: false,
    storedProfile: null,
    sensorLabel: 'Admin Sensor',
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    refreshBiometrics();
  }, []);

  const refreshBiometrics = async () => {
    const status = await checkBiometricAvailability();
    setBioState(status);
  };

  const handleEnrollAdminBio = async () => {
    setLoading(true);
    const result = await enrollBiometricCredential({
      id: 'admin_master_root',
      email: 'super@avenzsubng.com',
      fullName: 'AVENZA Super Administrator',
      role: 'super_admin',
    });

    if (result.success) {
      setStatusMsg('Super Admin passkey registered to this device.');
      await refreshBiometrics();
    } else {
      setStatusMsg(result.error || 'Biometric enrollment failed.');
    }
    setLoading(false);
  };

  const handleRevokeAdminBio = async () => {
    setLoading(true);
    await revokeBiometricCredential('admin_master_root');
    await refreshBiometrics();
    setStatusMsg('Super Admin biometric credentials revoked.');
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#060A12] text-slate-100 flex flex-col justify-between pb-20">
      {/* Admin Operations Header */}
      <header className="sticky top-0 z-40 bg-[#080E1B]/95 backdrop-blur-md border-b border-sky-500/30 px-4 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-950 border border-sky-500/40 p-2 flex items-center justify-center text-sky-400">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-extrabold text-white">AVENZA Admin</h1>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-950/80 text-rose-400 border border-rose-800/80 uppercase">
                AAL2 Super Admin
              </span>
            </div>
            <p className="text-xs text-slate-400">Operational Gateway: 2f52b9c4</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="py-1.5 px-3 rounded-xl bg-slate-900 border border-slate-800 text-rose-400 text-xs font-bold hover:bg-rose-950/40 transition-colors flex items-center gap-1.5"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Exit</span>
        </button>
      </header>

      {/* Status banner */}
      {statusMsg && (
        <div className="max-w-md mx-auto mt-4 px-4 py-3 bg-sky-950/80 border border-sky-500/40 rounded-2xl text-xs text-sky-200 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="text-slate-400 hover:text-white">✕</button>
        </div>
      )}

      {/* Main Admin Content */}
      <main className="flex-1 max-w-md w-full mx-auto px-4 py-5 space-y-5">
        
        {/* SECTION: OVERVIEW */}
        {section === 'overview' && (
          <div className="space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">System Telemetry</h2>

            <p className="p-4 rounded-2xl av-card text-xs text-slate-300">
              Live metrics are not connected yet. No user, volume or health figures are shown until they come from authorized queries.
            </p>
          </div>
        )}

        {/* SECTION: SERVICES */}
        {section === 'services' && (
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Provider Integrations</h2>
            {['MTN VTU Gateway', 'Airtel Direct VTU', 'Glo SME Data', '9mobile Data', 'Eko Electricity DisCo', 'Ikeja Electric DisCo', 'DStv / GOtv Subscriptions', 'WAEC e-PIN Dispenser'].map((p, i) => (
              <div key={i} className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">{p}</span>
                <span className="text-[10px] font-semibold text-amber-400 bg-amber-950/60 border border-amber-800/60 px-2 py-0.5 rounded-full">
                  Not connected
                </span>
              </div>
            ))}
          </div>
        )}

        {/* SECTION: AUDIT */}
        {section === 'audit' && (
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Security Audit Logs</h2>
            <p className="p-4 rounded-2xl av-card text-xs text-slate-300">Audit log viewing is not connected yet.</p>
          </div>
        )}

        {/* SECTION: SECURITY & BIOMETRIC PASSKEYS */}
        {section === 'security' && (
          <div className="space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Admin Passkey Vault</h2>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-sky-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Fingerprint className="w-5 h-5 text-sky-400" />
                  <span className="text-xs font-bold text-white">Super Admin Biometric Key</span>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  bioState.isEnrolled ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-slate-800 text-slate-400'
                }`}>
                  {bioState.isEnrolled ? 'Active' : 'Unregistered'}
                </span>
              </div>

              {bioState.isEnrolled ? (
                <button
                  type="button"
                  onClick={handleRevokeAdminBio}
                  disabled={loading}
                  className="w-full py-2.5 px-3 bg-rose-500/10 text-rose-300 border border-rose-500/30 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Revoke Admin Passkey</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleEnrollAdminBio}
                  disabled={loading}
                  className="w-full py-2.5 px-3 bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md"
                >
                  <Fingerprint className="w-4 h-4" />
                  <span>{loading ? 'Scanning Sensor...' : 'Enroll Super Admin Biometrics'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Admin Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#080E1B]/95 backdrop-blur-xl border-t border-sky-500/20 px-2 py-2 flex items-center justify-around max-w-md mx-auto">
        {[
          { id: 'overview', label: 'Overview', icon: Activity },
          { id: 'services', label: 'Services', icon: Layers },
          { id: 'audit', label: 'Audit', icon: FileText },
          { id: 'security', label: 'Security', icon: ShieldCheck },
        ].map((t) => {
          const Icon = t.icon;
          const isActive = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id as AdminSection)}
              className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all ${
                isActive ? 'text-sky-400 font-bold' : 'text-slate-500 font-medium'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] mt-1">{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default SuperAdminDashboard;
