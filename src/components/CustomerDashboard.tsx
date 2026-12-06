import { useEffect, useState } from 'react';
import { LOADER_MS, holdFor } from '../lib/hold';
import { BusyOverlay } from './AvenzaLoader';
import { FingerprintPrompt } from './FingerprintPrompt';
import { PaymentResult } from './dashboard/funding';
import { useSearchParams } from 'react-router-dom';
import { Bell, Headphones, UserRound, Eye, EyeOff, Plus, Gift, ArrowLeft, ChevronRight, House, ReceiptText, Wallet, Settings, Send, FileText } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { SERVICES, ServiceGrid, naira, type Customer, type Txn, type DataState } from './dashboard/shared';
import * as P from './dashboard/pages';
import { SupportFab } from './SupportFab';

const SKELETON_MS = LOADER_MS; // shown once, right after sign-in
const FRESH = 'avenza_fresh_login';

const TITLES: Record<string, string> = { services: 'All services', history: 'Transactions', receipt: 'Receipt', wallet: 'Wallet', fund: 'Add money', redeem: 'Redeem bonus', settings: 'Settings', security: 'Security', edit: 'Edit profile', password: 'Change password', beneficiaries: 'Beneficiaries', notifications: 'Notifications', support: 'Support', about: 'About' };
const NAV = [['home', 'Home', House], ['history', 'Transactions', ReceiptText], ['wallet', 'Wallet', Wallet], ['settings', 'Settings', Settings]] as const;

function Skeleton() {
  const bar = (c: string) => <div className={`av-skel ${c}`} />;
  return (
    <div role="status" aria-label="Preparing your dashboard" className="min-h-screen av-dash max-w-lg mx-auto p-4 space-y-4">
      <div className="flex items-center gap-3">{bar('w-11 h-11 rounded-full')}{bar('h-5 w-40 rounded-lg')}</div>
      {bar('h-48 rounded-3xl')}
      <div className="grid grid-cols-4 gap-3">{Array.from({ length: 4 }, (_, i) => <div key={i} className="av-skel h-14 rounded-2xl" />)}</div>
      <div className="grid grid-cols-4 gap-2.5">{Array.from({ length: 12 }, (_, i) => <div key={i} className="av-skel h-20 rounded-2xl" />)}</div>
      <p className="text-center text-xs text-[#8996AB]">Getting everything ready…</p>
    </div>
  );
}

export function CustomerDashboard({ user, onSignOut }: { user: Customer; onSignOut: () => void }) {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'home';
  const id = params.get('id') ?? '';
  const service = tab === 'service' ? SERVICES.find((s) => s.name === id) : undefined;
  const view = service || TITLES[tab] ? tab : 'home';
  const payRef = params.get('reference') ?? params.get('trxref') ?? '';
  const go: P.Go = (t, i) => { setParams(t === 'home' ? {} : i ? { tab: t, id: i } : { tab: t }); window.scrollTo(0, 0); };

  const [preparing, setPreparing] = useState(() => { try { return sessionStorage.getItem(FRESH) === '1'; } catch { return false; } });
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('avenza_hide_balance') === '1'; } catch { return false; } });
  const [balance, setBalance] = useState<number | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [state, setState] = useState<DataState>('loading');

  const load = async () => {
    setState('loading');
    try {
      const [profile, history] = await Promise.all([
        supabase.from('profiles').select('wallet_balance').eq('id', user.id).maybeSingle(),
        supabase.from('transactions').select('id,reference,service_category,service_provider,target_account,amount,status,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50),
      ]);
      if (profile.error || history.error) throw new Error('load failed');
      setBalance(profile.data ? Number(profile.data.wallet_balance) : null);
      setTxns((history.data ?? []) as Txn[]);
      setState('ready');
    } catch { setState('error'); }
  };
  useEffect(() => { load(); }, [user.id]);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => { setRefreshing(true); try { await holdFor(async () => { await load(); return true; }); } finally { setRefreshing(false); } };
  useEffect(() => {
    if (!preparing) return;
    const t = setTimeout(() => { try { sessionStorage.removeItem(FRESH); } catch { /* ignore */ } setPreparing(false); }, SKELETON_MS);
    return () => clearTimeout(t);
  }, [preparing]);

  if (preparing) return <Skeleton />;

  const money = hidden ? '₦ ••••••' : state === 'ready' && balance !== null ? naira(balance) : '₦ —';
  const toggle = () => { setHidden(!hidden); try { localStorage.setItem('avenza_hide_balance', hidden ? '0' : '1'); } catch { /* ignore */ } };
  const round = 'av-card w-10 h-10 rounded-xl flex items-center justify-center shrink-0';
  const heading = (title: string, to: string) => <div className="flex items-center justify-between"><h2 className="text-sm font-bold">{title}</h2><button type="button" onClick={() => go(to)} className="flex items-center text-xs font-semibold text-[#25DDF5] py-1">See all<ChevronRight className="w-3.5 h-3.5" /></button></div>;
  const receipt = (i: string) => go('receipt', i);

  return (
    <div className="min-h-screen av-dash text-slate-100">
      {refreshing && <BusyOverlay message="Refreshing your dashboard" />}
      <header className="sticky top-0 z-30 max-w-lg mx-auto bg-[#080D1A]/95 px-4 py-3 flex items-center gap-2" style={{ paddingTop: 'calc(.75rem + env(safe-area-inset-top))' }}>
        {view === 'home'
          ? <button type="button" onClick={() => go('settings')} aria-label="My profile" className="av-pearl w-11 h-11 rounded-full flex items-center justify-center text-[#102448]"><UserRound className="w-6 h-6" /></button>
          : <button type="button" onClick={() => go('home')} aria-label="Back to home" className={round}><ArrowLeft className="w-5 h-5" /></button>}
        <div className="flex-1 min-w-0">
          {view === 'home' && <p className="text-[11px] text-[#8996AB]">Welcome back</p>}
          <h1 className="truncate text-base font-extrabold">{view === 'home' ? user.fullName?.split(' ')[0] || 'Customer' : service?.name ?? TITLES[view]}</h1>
        </div>
        <button type="button" onClick={() => go('notifications')} aria-label="Notifications" className={round}><Bell className="w-5 h-5" /></button>
        <button type="button" onClick={() => go('support')} aria-label="Support" className={round}><Headphones className="w-5 h-5" /></button>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-2 space-y-4" style={{ paddingBottom: 'calc(10rem + env(safe-area-inset-bottom))' }}>
        {view === 'home' && (
          <>
            <section aria-label="Wallet" className="av-wallet rounded-[1.6rem] p-5">
              <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-xs font-black tracking-[0.25em] av-silver-text"><img src="/avenza-logo.png" alt="" className="w-8 h-8 object-contain" />AVENZA</span><span className="av-chip" aria-hidden="true" /></div>
              <button type="button" onClick={toggle} aria-pressed={hidden} className="mt-4 flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#C8D1DF]">Available balance {hidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
              <p className="text-[2rem] leading-tight font-black text-white truncate">{money}</p>
              <div className="mt-3 flex justify-between gap-3 text-[11px] text-[#8996AB]"><span className="truncate uppercase tracking-wider text-[#C8D1DF]">{user.fullName}</span><span className="shrink-0">Bonus ₦ —</span></div>
              <p className="mt-1 text-[10px] text-[#8996AB]">Funding account number not issued yet</p>
            </section>
            <div className="av-card -mt-1 rounded-2xl grid grid-cols-4 py-3">
              {([['Add money', Plus, () => go('fund')], ['Transfer', Send, () => go('service', 'Transfers')], ['Redeem', Gift, () => go('redeem')], ['Statement', FileText, () => go('history')]] as const).map(([label, Icon, act]) => (
                <button key={label} type="button" onClick={act} className="av-press flex flex-col items-center gap-1.5 text-[10px] font-semibold"><span className="av-action"><Icon className="w-5 h-5" /></span>{label}</button>
              ))}
            </div>
            <FingerprintPrompt />
            {state === 'error' && <button type="button" onClick={refresh} className="text-xs text-[#25DDF5] underline">Couldn't load your wallet. Retry</button>}
            {heading('Quick services', 'services')}
            <ServiceGrid items={SERVICES.slice(0, 16)} onPick={(n) => go('service', n)} />
            {heading('Recent transactions', 'history')}
            <P.TransactionList items={txns.slice(0, 3)} state={state} retry={refresh} onPick={receipt} />
          </>
        )}
        {view === 'services' && <P.ServicesPage go={go} />}
        {service && <P.ServicePage key={service.name} service={service} userId={user.id} />}
        {view === 'history' && <P.TransactionsPage items={txns} state={state} retry={refresh} onPick={receipt} />}
        {view === 'receipt' && <P.ReceiptPage txn={txns.find((t) => t.id === id)} />}
        {view === 'fund' && payRef && <PaymentResult key={payRef} reference={payRef} onFinished={load} onClose={(again) => go(again ? 'fund' : 'wallet')} />}
        {(view === 'wallet' || view === 'fund' || view === 'redeem') && !(view === 'fund' && payRef) && <P.WalletPage money={money} mode={view} />}
        {view === 'wallet' && <P.TransactionList items={txns} state={state} retry={refresh} onPick={receipt} />}
        {view === 'settings' && <P.SettingsPage user={user} go={go} onSignOut={onSignOut} />}
        {view === 'security' && <P.SecurityPage />}
        {view === 'edit' && <P.EditProfilePage user={user} />}
        {view === 'password' && <P.PasswordPage />}
        {view === 'beneficiaries' && <P.BeneficiariesPage userId={user.id} />}
        {view === 'notifications' && <P.NotificationsPage />}
        {view === 'support' && <P.SupportPage />}
        {view === 'about' && <P.AboutPage />}
      </main>

      <SupportFab raised />

      <nav aria-label="Main" className="av-nav fixed bottom-0 inset-x-0 z-40 max-w-lg mx-auto grid grid-cols-4 rounded-t-3xl px-2 pt-2 av-safe-bottom">
        {NAV.map(([key, label, Icon]) => (
          <button key={key} type="button" onClick={() => go(key)} aria-current={view === key ? 'page' : undefined} className={`flex flex-col items-center gap-1 py-1 text-[10px] font-semibold ${view === key ? 'text-white' : 'text-[#8996AB]'}`}>
            <span className={view === key ? 'av-action' : 'w-10 h-10 flex items-center justify-center'}><Icon className="w-5 h-5" /></span>{label}
          </button>
        ))}
      </nav>
    </div>
  );
}

export default CustomerDashboard;
