import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Smartphone, RadioTower, Zap, Tv, GraduationCap, BookOpen, ClipboardCheck, Plane, MessageSquare, Cpu,
  Smile, PhoneCall, Store, AtSign, ArrowLeftRight, CreditCard, Users, RefreshCw, Globe, Droplets, Trophy,
  Landmark, Bookmark, Gift, Receipt, Bell, Headphones, UserRound, Eye, EyeOff, Plus, Copy, Search,
  ArrowLeft, ChevronRight, LogOut, Mail, History,
} from 'lucide-react';
import { supabase, BUSINESS_CONTACT_EMAIL } from '../lib/supabase';
import { PasskeyManager } from './PasskeyManager';
import { AvenzaLoader } from './AvenzaLoader';

interface CustomerDashboardProps {
  user: { id?: string; email?: string; fullName?: string; phone?: string; state?: string; accountTier?: string };
  onSignOut: () => void;
}

type View = 'home' | 'services' | 'history' | 'profile' | 'support';
interface Service { name: string; icon: typeof Zap; tone: string; }

// None of these has a provider integration yet, so each one says so when tapped.
const SERVICES: Service[] = [
  { name: 'Data', icon: RadioTower, tone: 'blue' },
  { name: 'Airtime', icon: Smartphone, tone: 'cyan' },
  { name: 'Cable TV', icon: Tv, tone: 'violet' },
  { name: 'Electricity', icon: Zap, tone: 'gold' },
  { name: 'Flight', icon: Plane, tone: 'blue' },
  { name: 'Exam PIN', icon: GraduationCap, tone: 'violet' },
  { name: 'Bulk SMS', icon: MessageSquare, tone: 'green' },
  { name: 'E-SIM', icon: Cpu, tone: 'silver' },
  { name: 'Buy Smile', icon: Smile, tone: 'green' },
  { name: 'Buy Kirani', icon: PhoneCall, tone: 'violet' },
  { name: 'Buy Ratel', icon: Store, tone: 'rose' },
  { name: 'Buy Alpha', icon: AtSign, tone: 'cyan' },
  { name: 'Airtime Swap', icon: ArrowLeftRight, tone: 'rose' },
  { name: 'Virtual Card', icon: CreditCard, tone: 'blue' },
  { name: 'Refer & Earn', icon: Users, tone: 'gold' },
  { name: 'Currency Swap', icon: RefreshCw, tone: 'green' },
  { name: 'WAEC', icon: BookOpen, tone: 'cyan' },
  { name: 'NECO', icon: BookOpen, tone: 'green' },
  { name: 'JAMB', icon: ClipboardCheck, tone: 'gold' },
  { name: 'Internet', icon: Globe, tone: 'blue' },
  { name: 'Water', icon: Droplets, tone: 'cyan' },
  { name: 'Betting', icon: Trophy, tone: 'gold' },
  { name: 'Transfers', icon: Landmark, tone: 'silver' },
  { name: 'Beneficiaries', icon: Bookmark, tone: 'rose' },
];

interface Txn { id: string; reference: string; service_category: string; amount: number; status: string; created_at: string; }

const naira = (n: number) => '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 2 });

function Icon3D({ icon: Icon, tone }: { icon: typeof Zap; tone: string }) {
  return (
    <span className={`av-3d av-3d-${tone}`} aria-hidden="true">
      <Icon className="w-6 h-6" strokeWidth={2.4} />
    </span>
  );
}

export function CustomerDashboard({ user, onSignOut }: CustomerDashboardProps) {
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab') as View;
  const view: View = ['services', 'history', 'profile', 'support'].includes(requested) ? requested : 'home';
  const open = (v: View) => { setParams(v === 'home' ? {} : { tab: v }); window.scrollTo(0, 0); };

  const [query, setQuery] = useState('');
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('avenza_hide_balance') === '1'; } catch { return false; } });
  const [balance, setBalance] = useState<number | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [dataState, setDataState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [toast, setToast] = useState('');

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
  useEffect(() => { loadData(); }, [user.id]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleHidden = () => {
    setHidden(!hidden);
    try { localStorage.setItem('avenza_hide_balance', hidden ? '0' : '1'); } catch { /* storage unavailable */ }
  };

  const name = user.fullName?.split(' ')[0] || user.email?.split('@')[0] || 'there';
  const money = hidden ? '₦ ••••' : dataState === 'ready' && balance !== null ? naira(balance) : '₦ —';

  const grid = (items: Service[]) => (
    <div className="grid grid-cols-4 gap-2.5">
      {items.map((s) => (
        <button key={s.name} type="button" onClick={() => setToast(`${s.name} is coming soon.`)} className="av-tile min-w-0">
          <Icon3D icon={s.icon} tone={s.tone} />
          <span className="text-[10px] font-semibold leading-tight text-center">{s.name}</span>
        </button>
      ))}
    </div>
  );

  const transactions = (limit: number) => (
    <div className="space-y-2">
      {dataState === 'loading' && <AvenzaLoader size="sm" className="py-4" />}
      {dataState === 'error' && <button type="button" onClick={loadData} className="av-tile w-full p-4 text-xs">Couldn't load your data. Tap to retry.</button>}
      {dataState === 'ready' && !txns.length && <p className="av-tile p-5 text-xs text-[#8996AB]">No transactions yet.</p>}
      {dataState === 'ready' && txns.slice(0, limit).map((t) => (
        <div key={t.id} className="av-card rounded-2xl p-3 flex justify-between gap-3 text-xs">
          <div className="min-w-0">
            <p className="font-bold capitalize">{t.service_category.replace('_', ' ')}</p>
            <p className="text-[#8996AB] truncate">{t.reference} · {new Date(t.created_at).toLocaleDateString('en-NG')}</p>
          </div>
          <div className="text-right"><p className="font-bold">{naira(Number(t.amount))}</p><p className="text-[#C8D1DF]">{t.status}</p></div>
        </div>
      ))}
    </div>
  );

  const heading = (title: string, action?: ReactNode) => (
    <div className="flex items-center justify-between"><h2 className="text-sm font-bold">{title}</h2>{action}</div>
  );
  const seeAll = (v: View) => (
    <button type="button" onClick={() => open(v)} className="flex items-center text-xs font-semibold text-[#25DDF5] py-2">See all<ChevronRight className="w-3.5 h-3.5" /></button>
  );
  const round = 'av-glass w-10 h-10 rounded-xl flex items-center justify-center shrink-0';
  const row = 'av-card av-press w-full rounded-2xl p-3 flex items-center gap-3 text-sm font-semibold text-left';
  const titles = { services: 'All services', history: 'Transactions', profile: 'My profile', support: 'Support' };
  const results = SERVICES.filter((s) => s.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="min-h-screen av-dash text-slate-100">
      <header className="av-hero max-w-lg mx-auto rounded-b-[2rem] px-4 pb-5" style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top))' }}>
        <div className="flex items-center gap-2">
          {view === 'home' ? (
            <button type="button" onClick={() => open('profile')} aria-label="My profile and settings" className="av-pearl w-11 h-11 rounded-full flex items-center justify-center text-[#102448] shrink-0"><UserRound className="w-6 h-6" /></button>
          ) : (
            <button type="button" onClick={() => open('home')} aria-label="Back to home" className={round}><ArrowLeft className="w-5 h-5" /></button>
          )}
          <h1 className="flex-1 min-w-0 truncate text-lg font-extrabold">{view === 'home' ? `Hello, ${name}` : titles[view]}</h1>
          <button type="button" onClick={() => setToast('No notifications yet.')} aria-label="Notifications" className={round}><Bell className="w-5 h-5" /></button>
          <button type="button" onClick={() => open('support')} aria-label="Support" className={round}><Headphones className="w-5 h-5" /></button>
        </div>

        {view === 'home' && (
          <>
            <div className="grid grid-cols-2 gap-3 mt-5">
              <div className="min-w-0">
                <button type="button" onClick={toggleHidden} aria-pressed={hidden} className="flex items-center gap-1.5 text-xs text-[#C8D1DF]">
                  Available balance {hidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <p className="text-2xl font-black mt-1 truncate">{money}</p>
              </div>
              <div><p className="text-xs text-[#C8D1DF]">Cashback / Bonus</p><p className="text-lg font-extrabold mt-1">₦ —</p></div>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <button type="button" onClick={() => setToast('Wallet funding is not set up yet.')} className="av-glass rounded-xl py-3 text-xs font-bold flex items-center justify-center gap-1.5"><Plus className="w-4 h-4" />Add Money</button>
              <button type="button" onClick={() => setToast('Bonus redemption is not set up yet.')} className="av-glass rounded-xl py-3 text-xs font-bold flex items-center justify-center gap-1.5"><Gift className="w-4 h-4" />Redeem Bonus</button>
            </div>
            <div className="av-pearl rounded-2xl mt-3 p-3 flex items-center gap-3 text-[#080D1A]">
              <Icon3D icon={Landmark} tone="blue" />
              <div className="min-w-0 flex-1"><p className="text-xs font-bold">Funding account</p><p className="text-[11px] text-[#4A566D]">No account number issued yet</p></div>
              <Copy className="w-4 h-4 text-[#8996AB]" aria-hidden="true" />
            </div>
          </>
        )}
      </header>

      {toast && <p role="status" className="av-pearl fixed bottom-6 left-4 right-4 max-w-sm mx-auto z-50 rounded-2xl p-3 text-center text-xs font-bold text-[#080D1A]">{toast}</p>}

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4" style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))' }}>
        {view === 'home' && (
          <>
            {heading('Quick services', seeAll('services'))}
            {grid(SERVICES.slice(0, 16))}
            <div className="av-card rounded-2xl p-3 flex items-center gap-3">
              <Icon3D icon={Headphones} tone="green" />
              <p className="flex-1 text-xs text-[#C8D1DF]">Need help? Contact AVENZA support.</p>
              <button type="button" onClick={() => open('support')} className="av-primary rounded-xl px-3 py-2.5 text-xs font-bold">Contact</button>
            </div>
            {heading('Recent transactions', seeAll('history'))}
            {transactions(3)}
          </>
        )}

        {view === 'services' && (
          <>
            <label className="av-field rounded-xl flex items-center gap-2 px-3">
              <Search className="w-4 h-4 text-[#8996AB]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search services" aria-label="Search services" className="flex-1 bg-transparent py-3 text-sm outline-none" />
            </label>
            {results.length ? grid(results) : <p className="text-xs text-center text-[#8996AB] py-6">No service matches your search.</p>}
          </>
        )}

        {view === 'history' && transactions(20)}

        {view === 'profile' && (
          <>
            <section className="av-card rounded-3xl p-4 flex items-center gap-3">
              <Icon3D icon={UserRound} tone="silver" />
              <div className="min-w-0 text-xs text-[#C8D1DF]">
                <p className="text-sm font-bold text-white">{user.fullName || name}</p>
                <p className="truncate">{user.email}</p>
                <p>{[user.phone, user.state].filter(Boolean).join(' · ')}</p>
              </div>
            </section>
            <PasskeyManager />
            <button type="button" onClick={() => open('history')} className={row}><History className="w-5 h-5 text-[#25DDF5]" />Transaction history</button>
            <button type="button" onClick={() => open('history')} className={row}><Receipt className="w-5 h-5 text-[#25DDF5]" />Receipts and references</button>
            <button type="button" onClick={() => open('support')} className={row}><Headphones className="w-5 h-5 text-[#25DDF5]" />Help and support</button>
            <button type="button" onClick={onSignOut} className={`${row} text-rose-300`}><LogOut className="w-5 h-5" />Sign out</button>
          </>
        )}

        {view === 'support' && (
          <a href={`mailto:${BUSINESS_CONTACT_EMAIL}`} className={row}><Mail className="w-5 h-5 text-[#25DDF5]" /><span className="min-w-0 break-all">{BUSINESS_CONTACT_EMAIL}</span></a>
        )}
      </main>
    </div>
  );
}

export default CustomerDashboard;
