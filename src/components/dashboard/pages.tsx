import { useState, type FormEvent, type ReactNode } from 'react';
import { Search, ChevronRight, Mail, UserRound, Lock, Fingerprint, Bell, Users, Info, LogOut, Receipt, Trash2, Copy, ArrowLeft } from 'lucide-react';
import { supabase, BUSINESS_CONTACT_EMAIL } from '../../lib/supabase';
import { NIGERIAN_STATES, validateNigerianPhone } from '../../types/auth';
import { PasskeyManager } from '../PasskeyManager';
import { TwoFactorCard } from '../TwoFactor';
import { AvenzaLoader } from '../AvenzaLoader';
import { SERVICES, ServiceGrid, Icon3D, naira, type Customer, type Txn, type DataState, type Service } from './shared';

export type Go = (tab: string, id?: string) => void;

const input = 'av-field w-full rounded-xl px-3 py-3 text-sm text-white outline-none';
const button = 'av-primary w-full rounded-xl py-3 text-sm font-bold';
const Label = ({ text, children }: { text: string; children: ReactNode }) => <label className="block space-y-1"><span className="text-[11px] font-semibold text-[#C8D1DF]">{text}</span>{children}</label>;
const Note = ({ children }: { children: ReactNode }) => <p role="status" className="av-card rounded-2xl p-4 text-xs text-[#C8D1DF]">{children}</p>;
const Row = ({ icon: Icon, text, onClick, danger }: { icon: typeof Mail; text: string; onClick: () => void; danger?: boolean }) => (
  <button type="button" onClick={onClick} className={`av-card av-press w-full rounded-2xl p-3.5 flex items-center gap-3 text-sm font-semibold text-left ${danger ? 'text-rose-300' : ''}`}>
    <Icon className="w-5 h-5 text-[#25DDF5]" /><span className="flex-1">{text}</span><ChevronRight className="w-4 h-4 text-[#8996AB]" />
  </button>
);

export function ServicesPage({ go }: { go: Go }) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('All');
  const list = SERVICES.filter((s) => (group === 'All' || s.group === group) && s.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <label className="av-field rounded-xl flex items-center gap-2 px-3"><Search className="w-4 h-4 text-[#8996AB]" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search services" aria-label="Search services" className="flex-1 bg-transparent py-3 text-sm outline-none" /></label>
      <div className="flex flex-wrap gap-2">{['All', 'Telecom', 'Bills', 'Education', 'Money'].map((g) => <button key={g} type="button" aria-pressed={g === group} onClick={() => setGroup(g)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${g === group ? 'av-pearl text-[#080D1A]' : 'av-card text-[#C8D1DF]'}`}>{g}</button>)}</div>
      {list.length ? <ServiceGrid items={list} onPick={(n) => go('service', n)} /> : <Note>No service matches your search.</Note>}
    </>
  );
}

/** Order form for any service. No payment gateway is connected, so nothing is charged. */
export function ServicePage({ service }: { service: Service }) {
  const [provider, setProvider] = useState(service.providers[0] ?? '');
  const [target, setTarget] = useState('');
  const [amount, setAmount] = useState('');
  const [review, setReview] = useState(false);
  const [error, setError] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!target.trim()) return setError(`Enter the ${service.target.toLowerCase()}.`);
    if (service.target === 'Phone number' && !validateNigerianPhone(target).isValid) return setError('Enter a valid Nigerian phone number.');
    if (service.amount && !(Number(amount) > 0)) return setError('Enter an amount.');
    setError(''); setReview(true);
  };
  if (review) return (
    <div className="space-y-3">
      <div className="av-card rounded-3xl p-4 space-y-2 text-sm">
        {[['Service', service.name], ['Provider', provider], [service.target, target], ['Amount', service.amount ? naira(Number(amount)) : '']].filter(([, v]) => v).map(([k, v]) => <p key={k} className="flex justify-between gap-3"><span className="text-[#8996AB]">{k}</span><span className="font-bold text-right break-all">{v}</span></p>)}
      </div>
      <button type="button" disabled className={button}>Payment gateway not connected</button>
      <Note>Nothing was charged or sent. Payment will be enabled when a provider is connected.</Note>
      <button type="button" onClick={() => setReview(false)} className="w-full flex justify-center gap-1 py-2 text-xs text-[#C8D1DF]"><ArrowLeft className="w-4 h-4" />Edit details</button>
    </div>
  );
  return (
    <form onSubmit={submit} className="av-card rounded-3xl p-4 space-y-3">
      <div className="flex items-center gap-3"><Icon3D icon={service.icon} tone={service.tone} /><h2 className="font-bold">{service.name}</h2></div>
      {service.providers.length > 0 && <div className="grid grid-cols-3 gap-2">{service.providers.map((p) => <button key={p} type="button" aria-pressed={p === provider} onClick={() => setProvider(p)} className={`rounded-xl py-2.5 px-1 text-xs font-bold ${p === provider ? 'av-pearl text-[#080D1A]' : 'av-field text-[#C8D1DF]'}`}>{p}</button>)}</div>}
      <Label text={service.target}><input className={input} value={target} onChange={(e) => setTarget(e.target.value)} /></Label>
      {service.amount && <Label text="Amount (₦)"><input className={input} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} /></Label>}
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      <button type="submit" className={button}>Continue</button>
    </form>
  );
}

export function TransactionList({ items, state, retry, onPick }: { items: Txn[]; state: DataState; retry: () => void; onPick: (id: string) => void }) {
  if (state === 'loading') return <AvenzaLoader size="sm" className="py-4" />;
  if (state === 'error') return <button type="button" onClick={retry} className="av-card w-full rounded-2xl p-4 text-xs">Couldn't load your data. Tap to retry.</button>;
  if (!items.length) return <Note>No transactions yet.</Note>;
  return <div className="space-y-2">{items.map((t) => (
    <button key={t.id} type="button" onClick={() => onPick(t.id)} className="av-card av-press w-full rounded-2xl p-3 flex justify-between gap-3 text-xs text-left">
      <span className="min-w-0"><b className="block capitalize">{t.service_category.replace('_', ' ')}</b><span className="block truncate text-[#8996AB]">{t.reference} · {new Date(t.created_at).toLocaleDateString('en-NG')}</span></span>
      <span className="text-right"><b className="block">{naira(Number(t.amount))}</b><span className="text-[#C8D1DF]">{t.status}</span></span>
    </button>
  ))}</div>;
}

export function TransactionsPage(p: { items: Txn[]; state: DataState; retry: () => void; onPick: (id: string) => void }) {
  const [filter, setFilter] = useState('ALL');
  return (
    <>
      <div className="flex flex-wrap gap-2">{['ALL', 'SUCCESSFUL', 'PENDING', 'FAILED'].map((f) => <button key={f} type="button" aria-pressed={f === filter} onClick={() => setFilter(f)} className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${f === filter ? 'av-pearl text-[#080D1A]' : 'av-card'}`}>{f}</button>)}</div>
      <TransactionList {...p} items={p.items.filter((t) => filter === 'ALL' || t.status === filter)} />
      <p className="text-[11px] text-center text-[#8996AB]">Showing your latest 50 records.</p>
    </>
  );
}

export function ReceiptPage({ txn }: { txn?: Txn }) {
  const [copied, setCopied] = useState(false);
  if (!txn) return <Note>This record isn't available.</Note>;
  return (
    <div className="av-pearl rounded-3xl p-5 space-y-3 text-[#080D1A]">
      <p className="text-center text-3xl font-black">{naira(Number(txn.amount))}</p>
      <p className="text-center text-xs font-bold">{txn.status}</p>
      {[['Reference', txn.reference], ['Service', txn.service_category], ['Provider', txn.service_provider], ['Recipient', txn.target_account], ['Date', new Date(txn.created_at).toLocaleString('en-NG')]].filter(([, v]) => v).map(([k, v]) => <p key={k} className="flex justify-between gap-3 border-t border-[#C8D1DF] pt-2 text-xs"><span className="text-[#4A566D]">{k}</span><b className="text-right break-all">{v}</b></p>)}
      <button type="button" onClick={() => navigator.clipboard?.writeText(txn.reference).then(() => setCopied(true))} className="av-primary w-full rounded-xl py-3 text-xs font-bold flex justify-center gap-2"><Copy className="w-4 h-4" />{copied ? 'Copied' : 'Copy reference'}</button>
    </div>
  );
}

export function WalletPage({ money, mode }: { money: string; mode: 'wallet' | 'fund' | 'redeem' }) {
  return (
    <>
      <div className="av-card rounded-3xl p-5"><p className="text-xs text-[#8996AB]">{mode === 'redeem' ? 'Bonus balance' : 'Wallet balance'}</p><p className="text-3xl font-black">{mode === 'redeem' ? '₦ —' : money}</p></div>
      <Note>{mode === 'redeem' ? 'Bonus rewards are not active yet, so there is nothing to redeem.' : 'No funding gateway is connected yet. Do not send money to any account claiming to fund this wallet until an account number appears here.'}</Note>
    </>
  );
}

const SAVED = 'avenza_beneficiaries';
export function BeneficiariesPage({ userId }: { userId?: string }) {
  const key = `${SAVED}_${userId}`;
  const [list, setList] = useState<{ name: string; phone: string }[]>(() => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } });
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const save = (next: typeof list) => { setList(next); try { localStorage.setItem(key, JSON.stringify(next)); } catch { setError('Could not save on this device.'); } };
  const add = (e: FormEvent) => {
    e.preventDefault();
    const check = validateNigerianPhone(phone);
    if (!name.trim() || !check.isValid) return setError('Enter a name and a valid phone number.');
    setError(''); save([...list.filter((b) => b.phone !== check.normalized), { name: name.trim(), phone: check.normalized }]); setName(''); setPhone('');
  };
  return (
    <>
      <form onSubmit={add} className="av-card rounded-3xl p-4 space-y-3"><Label text="Name"><input className={input} value={name} onChange={(e) => setName(e.target.value)} /></Label><Label text="Phone number"><input className={input} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Label>{error && <p role="alert" className="text-xs text-rose-300">{error}</p>}<button className={button}>Save beneficiary</button></form>
      {list.map((b) => <div key={b.phone} className="av-card rounded-2xl p-3 flex items-center gap-3 text-sm"><span className="flex-1"><b className="block">{b.name}</b><span className="text-xs text-[#8996AB]">{b.phone}</span></span><button type="button" aria-label={`Remove ${b.name}`} onClick={() => save(list.filter((x) => x.phone !== b.phone))} className="p-2 text-rose-300"><Trash2 className="w-4 h-4" /></button></div>)}
      <p className="text-[11px] text-[#8996AB] text-center">Saved on this device only.</p>
    </>
  );
}

export function SettingsPage({ user, go, onSignOut }: { user: Customer; go: Go; onSignOut: () => void }) {
  return (
    <>
      <div className="av-card rounded-3xl p-4 flex items-center gap-3"><Icon3D icon={UserRound} tone="silver" /><div className="min-w-0"><p className="font-bold">{user.fullName}</p><p className="truncate text-xs text-[#8996AB]">{user.email}</p></div></div>
      <Row icon={UserRound} text="Edit profile" onClick={() => go('edit')} />
      <Row icon={Fingerprint} text="Fingerprint and two-factor" onClick={() => go('security')} />
      <Row icon={Lock} text="Change password" onClick={() => go('password')} />
      <Row icon={Users} text="Beneficiaries" onClick={() => go('beneficiaries')} />
      <Row icon={Receipt} text="Receipts" onClick={() => go('history')} />
      <Row icon={Bell} text="Notifications" onClick={() => go('notifications')} />
      <Row icon={Mail} text="Help and support" onClick={() => go('support')} />
      <Row icon={Info} text="About AVENZA" onClick={() => go('about')} />
      <Row icon={LogOut} text="Sign out" onClick={onSignOut} danger />
    </>
  );
}

export function SecurityPage() { return <><PasskeyManager /><TwoFactorCard /></>; }

export function EditProfilePage({ user }: { user: Customer }) {
  const [name, setName] = useState(user.fullName ?? '');
  const [phone, setPhone] = useState(user.phone ?? '');
  const [state, setState] = useState(user.state ?? 'Lagos');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateNigerianPhone(phone);
    if (name.trim().length < 3 || !check.isValid) return setNote('Enter your full name and a valid phone number.');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ data: { full_name: name.trim(), phone: check.normalized, state } });
    setBusy(false);
    if (error) return setNote(error.message);
    setNote('Saved. Reload the app to refresh your greeting.');
  };
  return (
    <form onSubmit={save} className="space-y-3"><Label text="Full name"><input className={input} value={name} onChange={(e) => setName(e.target.value)} /></Label><Label text="Phone number"><input className={input} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Label><Label text="State"><select className={input} value={state} onChange={(e) => setState(e.target.value)}>{NIGERIAN_STATES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></Label><button disabled={busy} className={button}>{busy ? 'Saving…' : 'Save changes'}</button>{note && <Note>{note}</Note>}</form>
  );
}

export function PasswordPage() {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [note, setNote] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8 || password !== again) return setNote('Use at least 8 characters and make both entries match.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return setNote(error.message);
    setPassword(''); setAgain(''); setNote('Password changed.');
  };
  return <form onSubmit={save} className="space-y-3"><Label text="New password"><input className={input} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Label><Label text="Repeat new password"><input className={input} type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></Label><button className={button}>Change password</button>{note && <Note>{note}</Note>}</form>;
}

export const NotificationsPage = () => <Note>You have no notifications.</Note>;
export const SupportPage = () => <><Note>Include your transaction reference when you write. Never send your password or codes.</Note><a href={`mailto:${BUSINESS_CONTACT_EMAIL}?subject=AVENZA%20support`} className={`${button} flex justify-center gap-2`}><Mail className="w-4 h-4" />Email support</a><p className="text-center text-xs text-[#8996AB] break-all">{BUSINESS_CONTACT_EMAIL}</p></>;
export const AboutPage = () => <Note>AVENZA: airtime, data and bill payments in one place. Services become available as providers are connected.</Note>;
