import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { AvenzaLoader } from './AvenzaLoader';
import {
  Smartphone, Wifi, Zap, Tv, GraduationCap, BookOpen, ClipboardCheck, Globe, School, Trophy,
  Droplets, Router, Plug, History, Wallet, Landmark, Users, Bookmark, Bell, Headphones,
  Shield, ShieldCheck, Fingerprint, UserCog, Gift, Receipt, LogOut, House, LayoutGrid, Search, Trash2, Sparkles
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
type Category = 'Telecom' | 'Bills' | 'Education' | 'Money' | 'Account';

interface Service { name: string; icon: typeof Wallet; category: Category; tab?: TabType; }

// Entries without a tab have no working integration yet and say so.
const SERVICES: Service[] = [
  { name: 'Airtime', icon: Smartphone, category: 'Telecom' },
  { name: 'Data', icon: Wifi, category: 'Telecom' },
  { name: 'Electricity', icon: Zap, category: 'Bills' },
  { name: 'Cable TV', icon: Tv, category: 'Bills' },
  { name: 'WAEC', icon: GraduationCap, category: 'Education' },
  { name: 'NECO', icon: BookOpen, category: 'Education' },
  { name: 'JAMB', icon: ClipboardCheck, category: 'Education' },
  { name: 'Internet', icon: Globe, category: 'Telecom' },
  { name: 'Education', icon: School, category: 'Education' },
  { name: 'Betting Wallet', icon: Trophy, category: 'Money' },
  { name: 'Water', icon: Droplets, category: 'Bills' },
  { name: 'Broadband', icon: Router, category: 'Telecom' },
  { name: 'Utilities', icon: Plug, category: 'Bills' },
  { name: 'History', icon: History, category: 'Account', tab: 'history' },
  { name: 'Fund Wallet', icon: Wallet, category: 'Money' },
  { name: 'Transfers', icon: Landmark, category: 'Money' },
  { name: 'Beneficiaries', icon: Users, category: 'Account' },
  { name: 'Saved', icon: Bookmark, category: 'Account' },
  { name: 'Notifications', icon: Bell, category: 'Account' },
  { name: 'Support', icon: Headphones, category: 'Account', tab: 'support' },
  { name: 'Security', icon: Shield, category: 'Account', tab: 'security' },
  { name: 'Biometrics', icon: Fingerprint, category: 'Account', tab: 'security' },
  { name: 'Profile', icon: UserCog, category: 'Account' },
  { name: 'Referrals', icon: Gift, category: 'Account' },
  { name: 'Receipts', icon: Receipt, category: 'Account', tab: 'history' },
];

const ACCENT: Record<Category, string> = {
  Telecom: 'text-[#20DFFF]', Bills: 'text-[#287BFF]', Education: 'text-[#C7D0E0]',
  Money: 'text-[#7FB0FF]', Account: 'text-[#9BEFFF]',
};

interface Txn { id: string; reference: string; service_category: string; amount: number; status: string; created_at: string; }

const naira = (n: number) => '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 2 });

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({ user, onSignOut }) => {
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab') as TabType;
  const activeTab: TabType = ['services', 'history', 'security', 'support'].includes(requested) ? requested : 'home';
  const setActiveTab = (tab: TabType) => setParams(tab === 'home' ? {} : { tab });
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Category | 'All'>('All');
  const [balance, setBalance] = useState<number | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [dataState, setDataState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadData = async () => {
    setDataState('loading');
    try {
      const [profile, history] = await Promise.all([
        supabase.from('profiles').select('wallet_balance').eq('id', user.id).maybeSingle(),
        supabase.from('transactions').select('id,reference,service_category,amount,status,created_at')
          .eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
      ]);
      if (profile.error || history.error) throw new Error('load failed');
      setBalance(profile.data ? Number(profile.data.wallet_balance) : null);
      setTxns((history.data ?? []) as Txn[]);
      setDataState('ready');
    } catch {
      setDataState('error');
    }
  };

  useEffect(() => {
    loadData();
  }, [user.id]);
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

  const openService = (s: Service) => (s.tab ? setActiveTab(s.tab) : showToast(`${s.name} is not available yet.`));
  const matches = SERVICES.filter((s) => (filter === 'All' || s.category === filter) && s.name.toLowerCase().includes(query.trim().toLowerCase()));
  const grid = (items: Service[]) => (
    <div className="grid grid-cols-4 gap-2">
      {items.map((s) => (
        <button key={s.name} type="button" onClick={() => openService(s)} className="av-card av-press rounded-2xl py-3 px-1 flex flex-col items-center gap-1.5 min-w-0">
          <s.icon className={`w-6 h-6 ${ACCENT[s.category]}`} />
          <span className="text-[10px] leading-tight text-center">{s.name}</span>
          {!s.tab && <span className="text-[9px] text-slate-500">Soon</span>}
        </button>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen av-bg text-slate-100 flex flex-col">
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
            <p className="text-xs text-slate-400">{user.fullName ? `Hello, ${user.fullName.split(' ')[0]}` : user.email?.split('@')[0]}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => showToast('Notifications are not available yet.')}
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

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-4 pb-28 space-y-4">
        {activeTab === 'home' && (
          <>
            <section className="av-card rounded-3xl p-5">
              <div className="flex items-center justify-between text-xs text-[#C7D0E0]">
                <span className="flex items-center gap-1.5"><Wallet className="w-4 h-4 text-[#20DFFF]" />Available balance</span>
                <span>{dataState === 'error' ? 'Unavailable' : dataState === 'loading' ? 'Checking…' : balance === null ? 'No wallet yet' : 'Wallet'}</span>
              </div>
              <p className="text-3xl font-extrabold text-[#F7FAFF] mt-2">{dataState === 'ready' && balance !== null ? naira(balance) : '₦ —'}</p>
              <div className="flex gap-2 mt-4">
                <button type="button" disabled className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-[#202B40] text-slate-400">Funding unavailable</button>
                <button type="button" onClick={() => setActiveTab('history')} className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-[#1648D8] text-white av-press">Statement</button>
              </div>
              {dataState === 'error' && (
                <button type="button" onClick={loadData} className="mt-3 text-xs text-[#20DFFF] underline">Couldn't load your wallet. Retry</button>
              )}
            </section>
            <section>
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-bold">Quick services</h2>
                <button type="button" onClick={() => setActiveTab('services')} className="text-xs text-[#20DFFF] py-2">All services</button>
              </div>
              {grid(SERVICES.slice(0, 8))}
            </section>
          </>
        )}

        {activeTab === 'services' && (
          <section className="space-y-3">
            <h2 className="text-base font-bold">All services</h2>
            <label className="av-card rounded-xl flex items-center gap-2 px-3">
              <Search className="w-4 h-4 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search services" aria-label="Search services" className="flex-1 bg-transparent py-3 text-sm outline-none" />
            </label>
            <div className="flex flex-wrap gap-2">
              {(['All', 'Telecom', 'Bills', 'Education', 'Money', 'Account'] as const).map((c) => (
                <button key={c} type="button" onClick={() => setFilter(c)} aria-pressed={filter === c}
                  className={`px-3 py-1.5 rounded-full text-xs border ${filter === c ? 'bg-[#1648D8] border-[#287BFF] text-white' : 'border-[#202B40] text-[#C7D0E0]'}`}>{c}</button>
              ))}
            </div>
            {matches.length ? grid(matches) : <p className="text-xs text-slate-400 py-6 text-center">No service matches your search.</p>}
          </section>
        )}

        {activeTab === 'history' && (
          <section className="space-y-2">
            <h2 className="text-base font-bold">Transaction history</h2>
            {dataState === 'loading' && <AvenzaLoader size="sm" className="py-6" />}
            {dataState === 'error' && <button type="button" onClick={loadData} className="av-card rounded-2xl p-4 w-full text-xs">Couldn't load transactions. Tap to retry.</button>}
            {dataState === 'ready' && !txns.length && <p className="av-card rounded-2xl p-6 text-center text-xs text-slate-400">No transactions yet.</p>}
            {dataState === 'ready' && txns.map((t) => (
              <div key={t.id} className="av-card rounded-2xl p-3.5 flex justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-bold capitalize">{t.service_category.replace('_', ' ')}</p>
                  <p className="text-slate-400 truncate">{t.reference} · {new Date(t.created_at).toLocaleDateString('en-NG')}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{naira(Number(t.amount))}</p>
                  <p className="text-[#C7D0E0]">{t.status}</p>
                </div>
              </div>
            ))}
          </section>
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
                    ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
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
                <ShieldCheck className="w-4 h-4 text-blue-400" />
                <h3 className="text-xs font-bold text-white">Security Credentials</h3>
              </div>
              <div className="text-xs text-slate-400 space-y-1">
                <p>Email: <span className="text-slate-200 font-mono">{user.email}</span></p>
                <p>Account Type: <span className="text-cyan-400 uppercase font-semibold">{user.accountTier || 'Standard'}</span></p>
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

      <nav className="fixed bottom-0 inset-x-0 z-40 max-w-lg mx-auto bg-[#0A101F]/95 border-t border-[#202B40] px-2 pt-2 av-safe-bottom flex justify-around">
        {([['home', 'Home', House], ['services', 'Services', LayoutGrid], ['history', 'History', History], ['security', 'Security', Shield], ['support', 'Support', Headphones]] as const).map(([id, label, Icon]) => (
          <button key={id} type="button" onClick={() => setActiveTab(id)} aria-current={activeTab === id ? 'page' : undefined}
            className={`flex flex-col items-center gap-1 px-3 py-1.5 text-[10px] ${activeTab === id ? 'text-[#20DFFF] font-bold' : 'text-slate-500'}`}>
            <Icon className="w-5 h-5" />{label}
          </button>
        ))}
      </nav>
    </div>
  );
};

export default CustomerDashboard;
