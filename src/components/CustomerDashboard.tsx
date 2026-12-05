import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  Wifi,
  Zap,
  Tv,
  GraduationCap,
  History,
  Shield,
  LogOut,
  Fingerprint,
  ChevronRight,
  Headphones,
  Bell,
  Sparkles,
  Wallet,
  ShieldCheck,
  CreditCard,
  Trash2
} from 'lucide-react';
import type { BiometricAvailability } from '../types/biometrics';
import {
  checkBiometricAvailability,
  enrollBiometricCredential,
  revokeBiometricCredential
} from '../lib/biometrics';

interface CustomerDashboardProps {
  user: {
    id?: string;
    email?: string;
    fullName?: string;
    phone?: string;
    state?: string;
    accountTier?: string;
    walletBalance?: number;
  };
  onSignOut: () => void;
}

type TabType = 'home' | 'services' | 'history' | 'security' | 'support';

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({ user, onSignOut }) => {
  const [activeTab, setActiveTab] = useState<TabType>('home');
  const [bioState, setBioState] = useState<BiometricAvailability>({
    isSupported: false,
    hasPlatformAuthenticator: false,
    isEnrolled: false,
    storedProfile: null,
    sensorLabel: 'Sensor',
  });
  const [bioActionLoading, setBioActionLoading] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    refreshBiometrics();
  }, []);

  const refreshBiometrics = async () => {
    const status = await checkBiometricAvailability();
    setBioState(status);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleEnrollBiometric = async () => {
    setBioActionLoading(true);
    const result = await enrollBiometricCredential({
      id: user.id || 'usr_current',
      email: user.email || 'customer@avenzsubng.com',
      fullName: user.fullName || 'AVENZA Customer',
      role: 'customer',
    });

    if (result.success) {
      showToast('Smart Fingerprint sensor linked to this device successfully!');
      await refreshBiometrics();
    } else {
      showToast(result.error || 'Failed to link fingerprint.');
    }
    setBioActionLoading(false);
  };

  const handleRevokeBiometric = async () => {
    setBioActionLoading(true);
    await revokeBiometricCredential(user.id);
    await refreshBiometrics();
    showToast('Biometric fingerprint credentials removed from this device.');
    setBioActionLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col justify-between pb-24">
      {/* Top App Header */}
      <header className="sticky top-0 z-40 bg-[#0A0F1D]/90 backdrop-blur-md border-b border-slate-800/80 px-4 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-950 border border-slate-800 p-1.5 flex items-center justify-center">
            <img src="/avenza.png" alt="AVENZA" className="w-full h-full object-contain" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-base font-extrabold tracking-tight text-white">AVENZA</h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 uppercase">
                {user.accountTier || 'Starter'}
              </span>
            </div>
            <p className="text-xs text-slate-400">{user.fullName || user.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => showToast('No new notifications')}
            className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:text-cyan-400 transition-colors"
          >
            <Bell className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onSignOut}
            title="Sign Out"
            className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-rose-400 hover:bg-rose-950/40 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Dynamic Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-sm p-3.5 bg-slate-900/95 border border-cyan-500/40 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs text-cyan-200 animate-fadeIn">
          <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
          <span className="flex-1">{toastMessage}</span>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-5 space-y-5">
        
        {/* TAB 1: HOME */}
        {activeTab === 'home' && (
          <>
            {/* Wallet & Balance Card */}
            <div className="relative rounded-3xl p-6 bg-gradient-to-br from-[#0B1528] via-[#0E1D38] to-[#08101E] border border-cyan-500/20 shadow-xl overflow-hidden group">
              <div className="absolute top-0 right-0 w-44 h-44 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
              
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-cyan-400" />
                  Primary Wallet Balance
                </span>
                <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold">
                  Active
                </span>
              </div>

              <div className="mb-4">
                <div className="text-3xl font-extrabold text-white tracking-tight flex items-baseline gap-1">
                  <span className="text-xl text-cyan-400 font-mono">₦</span>
                  <span>{(user.walletBalance || 0).toLocaleString('en-NG', { minimumFractionDigits: 2 })}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Ready for airtime, data and utility settlements</p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => showToast('Fund Wallet: Automated Virtual Accounts awaiting live bank partner.')}
                  className="py-2.5 px-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md transition-all active:scale-95"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Fund Wallet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className="py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Statement</span>
                </button>
              </div>
            </div>

            {/* Quick Digital Services Grid */}
            <div>
              <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Digital Services</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('services')}
                  className="text-xs text-cyan-400 hover:text-cyan-300 font-medium flex items-center gap-1"
                >
                  <span>View All</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => showToast('Airtime VTU: Selected provider integration configured.')}
                  className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 hover:border-cyan-500/40 transition-all group active:scale-95"
                >
                  <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-2 group-hover:scale-110 transition-transform">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-200">Airtime</span>
                  <span className="text-[10px] text-slate-500">Instant VTU</span>
                </button>

                <button
                  type="button"
                  onClick={() => showToast('Mobile Data: SME & Direct bundles configured.')}
                  className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 hover:border-cyan-500/40 transition-all group active:scale-95"
                >
                  <div className="w-11 h-11 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mb-2 group-hover:scale-110 transition-transform">
                    <Wifi className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-200">Data Bundle</span>
                  <span className="text-[10px] text-slate-500">All Networks</span>
                </button>

                <button
                  type="button"
                  onClick={() => showToast('Electricity: Token dispenser configured.')}
                  className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 hover:border-cyan-500/40 transition-all group active:scale-95"
                >
                  <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-2 group-hover:scale-110 transition-transform">
                    <Zap className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-200">Electricity</span>
                  <span className="text-[10px] text-slate-500">Tokens</span>
                </button>

                <button
                  type="button"
                  onClick={() => showToast('Cable TV: DStv, GOtv & StarTimes configured.')}
                  className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 hover:border-cyan-500/40 transition-all group active:scale-95"
                >
                  <div className="w-11 h-11 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-2 group-hover:scale-110 transition-transform">
                    <Tv className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-200">Cable TV</span>
                  <span className="text-[10px] text-slate-500">Recharge</span>
                </button>

                <button
                  type="button"
                  onClick={() => showToast('Exam PINs: WAEC, NECO & JAMB configured.')}
                  className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 hover:border-cyan-500/40 transition-all group active:scale-95"
                >
                  <div className="w-11 h-11 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-2 group-hover:scale-110 transition-transform">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-200">Exam PINs</span>
                  <span className="text-[10px] text-slate-500">WAEC / NECO</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('security')}
                  className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 hover:border-cyan-500/40 transition-all group active:scale-95"
                >
                  <div className="w-11 h-11 rounded-2xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400 mb-2 group-hover:scale-110 transition-transform">
                    <Fingerprint className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-200">Biometrics</span>
                  <span className="text-[10px] text-slate-500">{bioState.isEnrolled ? 'Active' : 'Setup'}</span>
                </button>
              </div>
            </div>

            {/* Biometric Status Banner */}
            {bioState.hasPlatformAuthenticator && !bioState.isEnrolled && (
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-cyan-500/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                    <Fingerprint className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white">Enable Fingerprint Login</h3>
                    <p className="text-[11px] text-slate-400">Touch your sensor to sign in next time</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleEnrollBiometric}
                  disabled={bioActionLoading}
                  className="py-1.5 px-3 bg-cyan-500 text-slate-950 font-bold rounded-lg text-xs hover:bg-cyan-400 transition-all shrink-0"
                >
                  {bioActionLoading ? 'Scanning...' : 'Enable'}
                </button>
              </div>
            )}
          </>
        )}

        {/* TAB 2: SERVICES CATALOGUE */}
        {activeTab === 'services' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-white">All Digital Services</h2>
            
            <div className="space-y-2.5">
              {[
                { title: 'MTN, Airtel, Glo & 9mobile Airtime', desc: 'Instant VTU top-up with 2% - 4% discount', status: 'Live Ready' },
                { title: 'SME & Corporate Data Plans', desc: '1GB up to 100GB monthly & daily packages', status: 'Live Ready' },
                { title: 'Electricity DisCo Pre-paid Tokens', desc: 'IKEDC, EKEDC, AEDC, IBEDC, PHED, KEDCO', status: 'Live Ready' },
                { title: 'Cable Television Subscriptions', desc: 'DStv, GOtv, StarTimes & Showmax monthly billing', status: 'Live Ready' },
                { title: 'WAEC Scratch Card Tokens', desc: 'Instant result checker e-PIN delivery', status: 'Live Ready' },
                { title: 'NECO & NABTEB Tokens', desc: 'Examination registration and validation PINs', status: 'Live Ready' },
                { title: 'JAMB Direct e-Facility', desc: 'UTME profile and mock PIN dispenser', status: 'Awaiting API Partner' },
              ].map((svc, i) => (
                <div key={i} className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-200">{svc.title}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">{svc.desc}</p>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    svc.status === 'Live Ready'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                  }`}>
                    {svc.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: TRANSACTION HISTORY */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-white">Transaction History</h2>
            <div className="p-8 rounded-3xl bg-slate-900/60 border border-slate-800/80 text-center">
              <History className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-300">No Transactions Yet</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Your purchase receipts, airtime top-ups and token records will appear here in real-time.
              </p>
            </div>
          </div>
        )}

        {/* TAB 4: SECURITY & BIOMETRIC SETTINGS */}
        {activeTab === 'security' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-white">Security & Biometrics</h2>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                    <Fingerprint className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white">Hardware Biometric Passkey</h3>
                    <p className="text-[11px] text-slate-400">{bioState.sensorLabel}</p>
                  </div>
                </div>

                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  bioState.isEnrolled
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                    : 'bg-slate-800 text-slate-400'
                }`}>
                  {bioState.isEnrolled ? 'Enrolled' : 'Not Linked'}
                </span>
              </div>

              {bioState.isEnrolled ? (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <p className="text-xs text-slate-400">
                    Enrolled on this device. You can sign in using your fingerprint sensor.
                  </p>
                  <button
                    type="button"
                    onClick={handleRevokeBiometric}
                    disabled={bioActionLoading}
                    className="w-full py-2.5 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Fingerprint from this Device</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <p className="text-xs text-slate-400">
                    Register your Android fingerprint sensor for instant, one-touch sign in.
                  </p>
                  <button
                    type="button"
                    onClick={handleEnrollBiometric}
                    disabled={bioActionLoading}
                    className="w-full py-2.5 px-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-md"
                  >
                    <Fingerprint className="w-4 h-4" />
                    <span>{bioActionLoading ? 'Scanning Hardware Sensor...' : 'Register Fingerprint Sensor'}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-bold text-white">Security Credentials</h3>
              </div>
              <div className="text-xs text-slate-400 space-y-1">
                <p>Email: <span className="text-slate-200 font-mono">{user.email}</span></p>
                <p>Account Type: <span className="text-cyan-400 uppercase font-semibold">{user.accountTier || 'Standard'}</span></p>
                <p>Transaction PIN: <span className="text-emerald-400 font-medium">Configured (4-Digit)</span></p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: SUPPORT */}
        {activeTab === 'support' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-white">Help & Customer Support</h2>
            <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
              <div className="flex items-center gap-3">
                <Headphones className="w-8 h-8 text-cyan-400" />
                <div>
                  <h3 className="text-sm font-bold text-white">AVENZA Care Desk</h3>
                  <p className="text-xs text-slate-400">Direct response from our engineering and support team</p>
                </div>
              </div>
              <div className="text-xs text-slate-300 space-y-2 pt-2 border-t border-slate-800 font-mono">
                <p>Email: companinyalerima@gmail.com</p>
                <p>Location: Nigeria (National Coverage)</p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Thumb-Friendly Mobile Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#0A0F1D]/95 backdrop-blur-xl border-t border-slate-800/90 px-2 py-2 flex items-center justify-around max-w-lg mx-auto">
        {[
          { id: 'home', label: 'Home', icon: Wallet },
          { id: 'services', label: 'Services', icon: Wifi },
          { id: 'history', label: 'History', icon: History },
          { id: 'security', label: 'Security', icon: Shield },
          { id: 'support', label: 'Support', icon: Headphones },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all duration-200 ${
                isActive
                  ? 'text-cyan-400 font-bold scale-105'
                  : 'text-slate-500 hover:text-slate-300 font-medium'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-cyan-400' : 'text-slate-500'}`} />
              <span className="text-[10px] mt-1">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default CustomerDashboard;
