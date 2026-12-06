import { useEffect, useState, type ReactNode } from 'react';
import {
  LayoutDashboard, Users, UserX, Store, KeyRound, Wallet, Landmark, Smartphone, Wifi, Zap, Tv, GraduationCap, BookOpen, ClipboardCheck, School,
  Plug, Gauge, Activity, AlertTriangle, Percent, Gift, LifeBuoy, Megaphone, ScrollText, Fingerprint, Webhook, Database, FileBarChart, Settings, Rocket,
  Menu, X, LogOut, ShieldAlert, ChevronRight, ReceiptText, UserRound, type LucideIcon,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { AvenzaLoader } from '../AvenzaLoader';
import { TwoFactorCard } from '../TwoFactor';
import { Awaiting } from './ui';
import { ConfirmSignOut } from '../ConfirmSignOut';
import { ProfileSheet } from './ProfileSheet';
import * as P from './pages';
import { Overview } from './Overview';

interface Item { id: string; label: string; icon: LucideIcon }
const GROUPS: { name: string; items: Item[] }[] = [
  { name: 'Overview', items: [{ id: 'overview', label: 'Overview and metrics', icon: LayoutDashboard }] },
  { name: 'People', items: [
    { id: 'customers', label: 'Customers', icon: Users }, { id: 'status', label: 'Registrations and status', icon: UserX },
    { id: 'agents', label: 'Agents and resellers', icon: Store }, { id: 'roles', label: 'Roles and permissions', icon: KeyRound }] },
  { name: 'Money', items: [
    { id: 'wallets', label: 'Wallets and balances', icon: Wallet }, { id: 'funding', label: 'Funding and reconciliation', icon: Landmark },
    { id: 'transactions', label: 'Transaction monitoring', icon: ReceiptText }, { id: 'failed', label: 'Failed, pending, refunded', icon: AlertTriangle },
    { id: 'pricing', label: 'Pricing and commissions', icon: Percent }, { id: 'promos', label: 'Promotions and referrals', icon: Gift }] },
  { name: 'Services', items: [
    { id: 'airtime', label: 'Airtime', icon: Smartphone }, { id: 'data', label: 'Data bundles', icon: Wifi }, { id: 'electricity', label: 'Electricity', icon: Zap },
    { id: 'cable', label: 'Cable TV', icon: Tv }, { id: 'waec', label: 'WAEC', icon: GraduationCap }, { id: 'neco', label: 'NECO', icon: BookOpen },
    { id: 'jamb', label: 'JAMB', icon: ClipboardCheck }, { id: 'education', label: 'Other education', icon: School }] },
  { name: 'Integrations', items: [
    { id: 'providers', label: 'Provider integrations', icon: Plug }, { id: 'providerwallet', label: 'Provider balances and alerts', icon: Gauge },
    { id: 'webhooks', label: 'API health and webhooks', icon: Webhook }] },
  { name: 'Support', items: [{ id: 'support', label: 'Support and complaints', icon: LifeBuoy }, { id: 'announce', label: 'Notifications and announcements', icon: Megaphone }] },
  { name: 'Security', items: [{ id: 'audit', label: 'Security audit logs', icon: ScrollText }, { id: 'authsettings', label: 'Authentication and biometrics', icon: Fingerprint }] },
  { name: 'System', items: [
    { id: 'dbhealth', label: 'Database and job health', icon: Database }, { id: 'reports', label: 'Reports and exports', icon: FileBarChart },
    { id: 'settings', label: 'Platform settings and branding', icon: Settings }, { id: 'readiness', label: 'Deployment readiness', icon: Rocket }, { id: 'diag', label: 'System diagnostics', icon: Activity }] },
];
const ALL = GROUPS.flatMap((g) => g.items);
const catIs = (c: string) => (s: { category: string }) => s.category === c;
const nameHas = (w: string) => (s: { provider_name: string; plan_name: string; provider_code: string }) => new RegExp(w, 'i').test(`${s.provider_name} ${s.plan_name} ${s.provider_code}`);

function Page({ id, go }: { id: string; go: (id: string) => void }): ReactNode {
  switch (id) {
    case 'overview': return <Overview go={go} />;
    case 'customers': return <P.Customers filter="all" />;
    case 'status': return <P.Customers filter="suspended" />;
    case 'agents': return <P.Customers filter="agents" />;
    case 'roles': return <P.Roles />;
    case 'wallets': return <P.Wallets />;
    case 'funding': return <><P.Payments /><P.Ledger type="FUNDING" /></>;
    case 'transactions': return <><P.Transactions /><P.Ledger /></>;
    case 'failed': return <P.Transactions status={['PENDING', 'PROCESSING', 'FAILED', 'REVERSED']} />;
    case 'pricing': return <P.Catalogue match={() => true} label="priced" />;
    case 'promos': return <Awaiting title="Promotions and referrals" needs="Decide the reward rules (amount, eligibility, limits). The database tables for them are not created yet." />;
    case 'airtime': return <P.Catalogue match={catIs('airtime')} label="airtime" />;
    case 'data': return <P.Catalogue match={catIs('data')} label="data" />;
    case 'electricity': return <P.Catalogue match={catIs('electricity')} label="electricity" />;
    case 'cable': return <P.Catalogue match={catIs('cable_tv')} label="cable TV" />;
    case 'waec': return <P.Catalogue match={nameHas('waec')} label="WAEC" />;
    case 'neco': return <P.Catalogue match={nameHas('neco')} label="NECO" />;
    case 'jamb': return <P.Catalogue match={nameHas('jamb')} label="JAMB" />;
    case 'education': return <P.Catalogue match={(s) => (s.category === 'education' || s.category === 'exam_pin') && !/waec|neco|jamb/i.test(`${s.provider_name} ${s.plan_name}`)} label="education" />;
    case 'providers': return <P.Providers />;
    case 'providerwallet': return <Awaiting title="Provider wallet balances" needs="A connected provider that exposes a balance endpoint, plus a server job that reads it. No balance is guessed or shown until then." />;
    case 'webhooks': return <P.Webhooks />;
    case 'support': return <P.Support />;
    case 'announce': return <P.Announcements />;
    case 'audit': return <P.AuditLogs />;
    case 'authsettings': return <P.AuthSettings />;
    case 'reports': return <P.Reports />;
    case 'settings': return <Awaiting title="Platform settings and branding" needs="Decide which settings should be editable (support contacts, limits, maintenance mode), then a settings table and policies can be added." />;
    default: return <P.Diagnostics />;
  }
}

export function AdminApp({ adminSession, onSignOut }: { adminSession?: unknown; onSignOut: () => void }) {
  const adminEmail = (adminSession as { email?: string } | null | undefined)?.email ?? '';
  const [profile, setProfile] = useState(false);
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [aal, setAal] = useState<'checking' | 'ok' | 'setup' | 'error'>('checking');
  const [id, setId] = useState('overview');
  const [open, setOpen] = useState(false);
  const check = async () => {
    setAal('checking');
    const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    setAal(error ? 'error' : data.currentLevel === 'aal2' ? 'ok' : 'setup');
  };
  useEffect(() => { check(); }, []);
  const go = (next: string) => { setId(next); setOpen(false); window.scrollTo(0, 0); };
  const current = ALL.find((i) => i.id === id) ?? ALL[0];

  if (aal === 'checking') return <div className="min-h-screen flex items-center justify-center"><AvenzaLoader size="lg" message="Checking administrator security" /></div>;
  if (aal !== 'ok') return (
    <div className="min-h-screen max-w-md mx-auto p-4 space-y-3">
      <div className="av-card rounded-2xl p-4 text-xs space-y-1"><p className="flex items-center gap-2 text-sm font-bold"><ShieldAlert className="w-5 h-5 text-amber-300" />Two-factor required</p><p className="text-[#C8D2E1]">The database only allows administrator actions from a two-factor session. Turn on your authenticator app below, then continue.</p></div>
      <TwoFactorCard />
      <button type="button" onClick={check} className="av-primary w-full rounded-xl py-3 text-sm font-bold">I have finished. Continue</button>
      <button type="button" onClick={onSignOut} className="w-full text-xs text-[#8493AA] py-2">Sign out</button>
    </div>
  );

  return (
    <div className="min-h-screen text-slate-100">
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-[#C8D2E1]/20 bg-gradient-to-r from-[#070B18] via-[#0a1a3d] to-[#123B80] px-3 py-2.5" style={{ paddingTop: 'calc(.6rem + env(safe-area-inset-top))' }}>
        <button type="button" onClick={() => setOpen(true)} aria-label="Open navigation" className="av-card flex h-11 w-11 items-center justify-center rounded-2xl"><Menu className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1"><p className="text-[10px] font-bold uppercase tracking-widest text-[#21D4F3]">AVENZA Operations</p><h1 className="truncate text-base font-extrabold">{current.label}</h1></div>
        <button type="button" onClick={() => setProfile(true)} aria-label="Open administrator profile" className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#C8D2E1]/70 bg-gradient-to-b from-[#2b5fb8] to-[#0b1a3a] text-white shadow-[0_3px_0_#050912]"><UserRound className="h-5 w-5" /></button>
      </header>

      {profile && <ProfileSheet email={adminEmail} onClose={() => setProfile(false)} onSecurity={() => { setProfile(false); go('authsettings'); }} onSignOut={() => { setProfile(false); setAsking(true); }} />}
      {asking && <ConfirmSignOut admin busy={leaving} onCancel={() => setAsking(false)} onConfirm={() => { setLeaving(true); onSignOut(); }} />}

      {open && <div className="fixed inset-0 z-40 bg-black/60" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside aria-label="Navigation" className={`fixed top-0 bottom-0 left-0 z-50 w-72 max-w-[85vw] overflow-y-auto bg-[#0b1226] border-r border-[#C8D2E1]/20 p-3 space-y-3 transition-transform ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between"><span className="flex items-center gap-2 font-black"><img src="/avenza-logo.png" alt="" className="w-8 h-8" />AVENZA</span><button type="button" onClick={() => setOpen(false)} aria-label="Close navigation" className="p-2"><X className="w-5 h-5" /></button></div>
        {GROUPS.map((g) => <div key={g.name}><p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#8493AA]">{g.name}</p>{g.items.map((i) => { const Icon = i.icon; return <button key={i.id} type="button" onClick={() => go(i.id)} aria-current={i.id === id ? 'page' : undefined} className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-xs font-semibold text-left ${i.id === id ? 'av-pearl text-[#080D1A]' : 'text-[#C8D2E1]'}`}><Icon className="w-4 h-4 shrink-0" /><span className="flex-1">{i.label}</span><ChevronRight className="w-3.5 h-3.5 opacity-50" /></button>; })}</div>)}
        <button type="button" onClick={() => { setOpen(false); setAsking(true); }} className="mt-2 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-xs font-semibold text-rose-300"><LogOut className="h-4 w-4" />Sign out</button>
      </aside>

      <main key={id} className="max-w-2xl mx-auto p-3 space-y-3 av-page-in" style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))' }}><Page id={id} go={go} /></main>
    </div>
  );
}
