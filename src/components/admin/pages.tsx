import { useState, type FormEvent } from 'react';
import { Download, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { PasskeyManager } from '../PasskeyManager';
import { TwoFactorCard } from '../TwoFactor';
import { Awaiting, Confirm, Panel, State, btn, downloadCsv, field, ghost, naira, useHold, useQuery, when } from './ui';

interface Customer { id: string; email: string; full_name: string; phone: string | null; state: string | null; role: string; status: string; wallet_balance: number; created_at: string }
interface Txn { id: string; reference: string; user_id: string; service_category: string; service_provider: string; target_account: string; amount: number; status: string; failure_reason: string | null; created_at: string }
interface Svc { id: string; category: string; provider_code: string; provider_name: string; plan_name: string; cost_price: number; selling_price: number; is_active: boolean }

const clean = (s: string) => s.replace(/[,()%*\\]/g, ' ').trim();
const CUSTOMER_COLS = 'id,email,full_name,phone,state,role,status,wallet_balance,created_at';
const Pill = ({ text, good }: { text: string; good?: boolean }) => <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${good ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[#202B40] text-[#C8D2E1]'}`}>{text}</span>;

export function Customers({ filter }: { filter: 'all' | 'suspended' | 'agents' }) {
  const [term, setTerm] = useState('');
  const [applied, setApplied] = useState('');
  const [target, setTarget] = useState<Customer | null>(null);
  const q = useQuery(async () => {
    let r = supabase.from('profiles').select(CUSTOMER_COLS).order('created_at', { ascending: false }).limit(50);
    if (filter === 'suspended') r = r.eq('status', 'suspended');
    if (filter === 'agents') r = r.eq('role', 'agent');
    const t = clean(applied);
    if (t) r = r.or(`email.ilike.%${t}%,full_name.ilike.%${t}%,phone.ilike.%${t}%`);
    return (await r) as { data: Customer[] | null; error: { message: string } | null };
  }, [filter, applied]);
  const search = (e: FormEvent) => { e.preventDefault(); setApplied(term); };
  return (
    <>
      <form onSubmit={search} className="flex gap-2"><label className="av-field flex-1 rounded-xl flex items-center gap-2 px-3"><Search className="w-4 h-4 text-[#8493AA]" /><input value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search customers" placeholder="Name, email or phone" className="flex-1 bg-transparent py-2.5 text-sm outline-none" /></label><button className={btn}>Search</button></form>
      <State loading={q.loading} error={q.error} retry={q.reload} empty={q.data && !q.data.length ? 'No customers found.' : undefined}>
        <div className="space-y-2">{q.data?.map((c) => (
          <div key={c.id} className="av-card rounded-xl p-3 text-xs flex items-center gap-2">
            <div className="min-w-0 flex-1"><p className="font-bold truncate">{c.full_name}</p><p className="truncate text-[#8493AA]">{c.email}{c.phone ? ` · ${c.phone}` : ''}</p><p className="mt-1 flex gap-1 flex-wrap"><Pill text={c.role} /><Pill text={c.status} good={c.status === 'active'} /><Pill text={naira(c.wallet_balance)} /></p></div>
            <button type="button" onClick={() => setTarget(c)} className={ghost}>{c.status === 'active' ? 'Suspend' : 'Activate'}</button>
          </div>))}</div>
      </State>
      {target && <Confirm title={`${target.status === 'active' ? 'Suspend' : 'Activate'} ${target.full_name}?`} body="The change is saved in the audit log." askReason onClose={() => setTarget(null)}
        onConfirm={async (reason) => { const { error } = await supabase.rpc('admin_set_account_status', { p_user: target.id, p_status: target.status === 'active' ? 'suspended' : 'active', p_reason: reason }); if (error) throw error; q.reload(); }} />}
    </>
  );
}

export function Roles() {
  const [target, setTarget] = useState<{ c: Customer; role: string } | null>(null);
  const q = useQuery(async () => (await supabase.from('profiles').select(CUSTOMER_COLS).order('role').order('created_at', { ascending: false }).limit(50)) as { data: Customer[] | null; error: { message: string } | null });
  return (
    <>
      <p className="text-[11px] text-[#8493AA]">Roles are changed only through a protected server function. You cannot change your own role.</p>
      <State loading={q.loading} error={q.error} retry={q.reload} empty={q.data && !q.data.length ? 'No accounts yet.' : undefined}>
        {q.data?.map((c) => (
          <div key={c.id} className="av-card rounded-xl p-3 text-xs flex items-center gap-2"><div className="min-w-0 flex-1"><p className="font-bold truncate">{c.full_name}</p><p className="truncate text-[#8493AA]">{c.email}</p></div>
            <select aria-label={`Role for ${c.full_name}`} value={c.role} onChange={(e) => e.target.value !== c.role && setTarget({ c, role: e.target.value })} className="av-field rounded-lg px-2 py-2 text-xs"><option value="customer">customer</option><option value="agent">agent</option><option value="super_admin">super_admin</option></select></div>))}
      </State>
      {target && <Confirm title={`Change role to ${target.role}?`} body={`${target.c.full_name} will gain or lose access immediately.`} askReason onClose={() => setTarget(null)}
        onConfirm={async (reason) => { const { error } = await supabase.rpc('admin_set_role', { p_user: target.c.id, p_role: target.role, p_reason: reason }); if (error) throw error; q.reload(); }} />}
    </>
  );
}

export function Wallets() {
  const [target, setTarget] = useState<Customer | null>(null);
  const [dir, setDir] = useState<'CREDIT' | 'DEBIT'>('CREDIT');
  const [amount, setAmount] = useState('');
  const [ref, setRef] = useState('');
  const q = useQuery(async () => (await supabase.from('profiles').select(CUSTOMER_COLS).order('wallet_balance', { ascending: false }).limit(50)) as { data: Customer[] | null; error: { message: string } | null });
  const open = (c: Customer) => { setTarget(c); setAmount(''); setRef(`ADM-${crypto.randomUUID()}`); };
  return (
    <>
      <State loading={q.loading} error={q.error} retry={q.reload} empty={q.data && !q.data.length ? 'No wallets yet.' : undefined}>
        {q.data?.map((c) => <div key={c.id} className="av-card rounded-xl p-3 text-xs flex items-center gap-2"><div className="min-w-0 flex-1"><p className="font-bold truncate">{c.full_name}</p><p className="font-black text-base">{naira(c.wallet_balance)}</p></div><button type="button" onClick={() => open(c)} className={ghost}>Adjust</button></div>)}
      </State>
      {target && <Confirm title={`Adjust wallet: ${target.full_name}`} body={`Current balance ${naira(target.wallet_balance)}. This writes a permanent ledger entry.`} askReason confirmLabel="Apply" onClose={() => setTarget(null)}
        extra={<div className="space-y-2"><div className="grid grid-cols-2 gap-2">{(['CREDIT', 'DEBIT'] as const).map((d) => <button key={d} type="button" aria-pressed={dir === d} onClick={() => setDir(d)} className={`rounded-xl py-2 text-xs font-bold ${dir === d ? 'av-pearl text-[#080D1A]' : 'av-field'}`}>{d === 'CREDIT' ? 'Add money' : 'Remove money'}</button>)}</div><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} aria-label="Amount in naira" placeholder="Amount (₦)" className={field} /></div>}
        onConfirm={async (reason) => { const { error } = await supabase.rpc('admin_adjust_wallet', { p_user: target.id, p_amount: Number(amount), p_direction: dir, p_reason: reason, p_reference: ref }); if (error) throw error; q.reload(); }} />}
    </>
  );
}

export function Ledger({ type }: { type?: string }) {
  const q = useQuery(async () => {
    let r = supabase.from('wallet_ledger').select('id,user_id,entry_type,direction,amount,balance_after,reference,reason,created_at').order('created_at', { ascending: false }).limit(50);
    if (type) r = r.eq('entry_type', type);
    return (await r) as { data: Record<string, unknown>[] | null; error: { message: string } | null };
  }, [type]);
  return (
    <>
      <State loading={q.loading} error={q.error} retry={q.reload} empty={q.data && !q.data.length ? (type === 'FUNDING' ? 'No verified funding yet. Funding entries are written only by the server after a gateway confirms payment.' : 'No ledger entries yet.') : undefined}>
        {q.data?.map((l) => <div key={String(l.id)} className="av-card rounded-xl p-3 text-xs"><p className="flex justify-between"><b>{String(l.entry_type)}</b><b>{l.direction === 'CREDIT' ? '+' : '−'}{naira(Number(l.amount))}</b></p><p className="text-[#8493AA] truncate">{String(l.reference)} · balance {naira(Number(l.balance_after))}</p>{l.reason ? <p className="text-[#C8D2E1]">{String(l.reason)}</p> : null}<p className="text-[#8493AA]">{when(String(l.created_at))}</p></div>)}
      </State>
      {type === 'FUNDING' && <Awaiting title="Settlement reconciliation" needs="Matching payments to Paystack's settlement payouts is not built yet. Use the Paystack dashboard for settlements until it is." />}
    </>
  );
}

const PAY_TONE: Record<string, boolean> = { SUCCESS: true };
export function Payments() {
  const { run, overlay } = useHold();
  const [note, setNote] = useState('');
  const q = useQuery(async () => (await supabase.from('payments').select('id,reference,user_id,amount,status,credited,gateway_response,channel,created_at').order('created_at', { ascending: false }).limit(100)) as { data: { id: string; reference: string; user_id: string; amount: number; status: string; credited: boolean; gateway_response: string | null; channel: string | null; created_at: string }[] | null; error: { message: string } | null });
  const check = async (reference: string) => {
    setNote('');
    try {
      const r = await run('Checking with Paystack', async () => await supabase.functions.invoke('paystack-verify', { body: { reference } }));
      setNote(r.error ? 'Could not check this payment. Is the Paystack function deployed and configured?' : `Paystack says: ${(r.data as { status?: string } | null)?.status ?? 'unknown'}`);
    } catch { setNote('Could not reach the payment service.'); }
    q.reload();
  };
  const review = q.data?.filter((p) => p.status === 'MISMATCH' || p.status === 'REVERSED').length ?? 0;
  return (
    <>
      {overlay}
      {review > 0 && <p role="alert" className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-200">{review} payment{review > 1 ? 's' : ''} need review (amount mismatch or reversal). No wallet was changed automatically.</p>}
      {note && <p role="status" className="text-xs text-[#C8D2E1]">{note}</p>}
      <State loading={q.loading} error={q.error} retry={q.reload} empty={q.data && !q.data.length ? 'No Paystack payments yet. They appear here when customers add money.' : undefined}>
        {q.data?.map((p) => (
          <div key={p.id} className="av-card rounded-xl p-3 text-xs space-y-1">
            <p className="flex justify-between"><b>{naira(p.amount)}</b><Pill text={p.status} good={PAY_TONE[p.status]} /></p>
            <p className="text-[#8493AA] break-all">{p.reference}{p.channel ? ` · ${p.channel}` : ''}</p>
            <p className="text-[#8493AA]">{when(p.created_at)} · {p.credited ? 'wallet credited' : 'not credited'}</p>
            {p.gateway_response && <p className="text-[#C8D2E1]">{p.gateway_response}</p>}
            {!p.credited && p.status !== 'FAILED' && p.status !== 'ABANDONED' && <button type="button" onClick={() => check(p.reference)} className={ghost}>Check with Paystack</button>}
          </div>))}
      </State>
    </>
  );
}

export function Transactions({ status }: { status?: string[] }) {
  const q = useQuery(async () => {
    let r = supabase.from('transactions').select('id,reference,user_id,service_category,service_provider,target_account,amount,status,failure_reason,created_at').order('created_at', { ascending: false }).limit(100);
    if (status) r = r.in('status', status);
    return (await r) as { data: Txn[] | null; error: { message: string } | null };
  }, [status?.join()]);
  return (
    <State loading={q.loading} error={q.error} retry={q.reload} empty={q.data && !q.data.length ? 'No transactions in this view.' : undefined}>
      {q.data?.map((t) => <div key={t.id} className="av-card rounded-xl p-3 text-xs"><p className="flex justify-between"><b className="capitalize">{t.service_category.replace('_', ' ')} · {t.service_provider}</b><b>{naira(t.amount)}</b></p><p className="text-[#8493AA] truncate">{t.reference} · {t.target_account}</p><p className="flex justify-between"><Pill text={t.status} good={t.status === 'SUCCESSFUL'} /><span className="text-[#8493AA]">{when(t.created_at)}</span></p>{t.failure_reason && <p className="text-rose-300">{t.failure_reason}</p>}</div>)}
    </State>
  );
}

export function Catalogue({ match, label }: { match: (s: Svc) => boolean; label: string }) {
  const [target, setTarget] = useState<Svc | null>(null);
  const [cost, setCost] = useState('');
  const [sell, setSell] = useState('');
  const q = useQuery(async () => (await supabase.from('services_catalog').select('id,category,provider_code,provider_name,plan_name,cost_price,selling_price,is_active').order('provider_name').limit(200)) as { data: Svc[] | null; error: { message: string } | null });
  const rows = q.data?.filter(match);
  const edit = (s: Svc) => { setTarget(s); setCost(String(s.cost_price)); setSell(String(s.selling_price)); };
  return (
    <>
      <State loading={q.loading} error={q.error} retry={q.reload} empty={rows && !rows.length ? `No ${label} products yet. Products are loaded from your provider once it is connected.` : undefined}>
        {rows?.map((s) => <div key={s.id} className="av-card rounded-xl p-3 text-xs flex items-center gap-2"><div className="min-w-0 flex-1"><p className="font-bold truncate">{s.provider_name} · {s.plan_name}</p><p className="text-[#8493AA]">Cost {naira(s.cost_price)} · Price {naira(s.selling_price)} · Margin {naira(s.selling_price - s.cost_price)}</p><Pill text={s.is_active ? 'On' : 'Off'} good={s.is_active} /></div><button type="button" onClick={() => edit(s)} className={ghost}>Edit</button></div>)}
      </State>
      {target && <Confirm title={target.plan_name} body="Prices and availability are saved in the audit log." confirmLabel="Save" onClose={() => setTarget(null)}
        extra={<div className="space-y-2"><input inputMode="decimal" aria-label="Cost price" value={cost} onChange={(e) => setCost(e.target.value.replace(/[^\d.]/g, ''))} placeholder="Cost price" className={field} /><input inputMode="decimal" aria-label="Selling price" value={sell} onChange={(e) => setSell(e.target.value.replace(/[^\d.]/g, ''))} placeholder="Selling price" className={field} /><label className="flex items-center gap-2 text-xs"><input type="checkbox" defaultChecked={target.is_active} onChange={(e) => { target.is_active = e.target.checked; }} />Available to customers</label></div>}
        onConfirm={async () => { const { error } = await supabase.rpc('admin_set_service', { p_service: target.id, p_active: target.is_active, p_cost: Number(cost), p_selling: Number(sell) }); if (error) throw error; q.reload(); }} />}
    </>
  );
}

export function Providers() {
  const { run, overlay } = useHold();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const q = useQuery(async () => (await supabase.from('provider_configs').select('id,code,name,status,notes').order('name')) as { data: { id: string; code: string; name: string; status: string; notes: string | null }[] | null; error: { message: string } | null });
  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[a-z0-9_-]{2,30}$/.test(code) || name.trim().length < 2) return setNote('Use a short lowercase code and a name.');
    const { error } = await run('Saving provider', async () => await supabase.from('provider_configs').insert({ code, name: name.trim() }));
    setNote(error ? error.message : 'Added as awaiting configuration.'); if (!error) { setCode(''); setName(''); q.reload(); }
  };
  return (
    <>
      {overlay}
      <form onSubmit={add} className="av-card rounded-2xl p-3 grid grid-cols-2 gap-2"><input aria-label="Provider code" value={code} onChange={(e) => setCode(e.target.value.toLowerCase())} placeholder="code, e.g. vtu-ng" className={field} /><input aria-label="Provider name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Display name" className={field} /><button className={`${btn} col-span-2`}>Add provider record</button>{note && <p role="status" className="col-span-2 text-xs text-[#C8D2E1]">{note}</p>}</form>
      <State loading={q.loading} error={q.error} retry={q.reload} empty={q.data && !q.data.length ? 'No provider records yet.' : undefined}>{q.data?.map((p) => <div key={p.id} className="av-card rounded-xl p-3 text-xs flex justify-between"><b>{p.name}</b><Pill text={p.status.replace('_', ' ')} good={p.status === 'live'} /></div>)}</State>
      <Awaiting title="Provider API connection" needs="API keys must be stored as server environment variables (Supabase Edge Function secrets), never in this app. A provider status only becomes sandbox or live after server code verifies a real response." />
    </>
  );
}

export function Webhooks() {
  const q = useQuery(async () => (await supabase.from('webhook_events').select('id,provider,event_id,signature_valid,processed,created_at').order('created_at', { ascending: false }).limit(50)) as { data: { id: string; provider: string; event_id: string; signature_valid: boolean; processed: boolean; created_at: string }[] | null; error: { message: string } | null });
  return <><State loading={q.loading} error={q.error} retry={q.reload} empty={q.data && !q.data.length ? 'No webhook events received yet.' : undefined}>{q.data?.map((w) => <div key={w.id} className="av-card rounded-xl p-3 text-xs"><p className="flex justify-between"><b>{w.provider}</b><Pill text={w.signature_valid ? 'signature ok' : 'bad signature'} good={w.signature_valid} /></p><p className="text-[#8493AA] truncate">{w.event_id} · {w.processed ? 'processed' : 'unprocessed'} · {when(w.created_at)}</p></div>)}</State><Awaiting title="Webhook receiver" needs="Deploy a server endpoint that checks each provider's signature and writes rows to webhook_events." /></>;
}

export function Support() {
  const { run, overlay } = useHold();
  const q = useQuery(async () => (await supabase.from('support_tickets').select('id,subject,message,status,created_at').order('created_at', { ascending: false }).limit(50)) as { data: { id: string; subject: string; message: string; status: string; created_at: string }[] | null; error: { message: string } | null });
  const set = async (id: string, status: string) => { const { error } = await run('Updating ticket', async () => await supabase.from('support_tickets').update({ status, updated_at: new Date().toISOString() }).eq('id', id)); if (!error) q.reload(); };
  return <>{overlay}<State loading={q.loading} error={q.error} retry={q.reload} empty={q.data && !q.data.length ? 'No support tickets.' : undefined}>{q.data?.map((t) => <div key={t.id} className="av-card rounded-xl p-3 text-xs space-y-1"><p className="flex justify-between"><b>{t.subject}</b><Pill text={t.status} good={t.status === 'resolved'} /></p><p className="text-[#C8D2E1] break-words">{t.message}</p><p className="flex gap-2">{['open', 'pending', 'resolved'].filter((s) => s !== t.status).map((s) => <button key={s} type="button" onClick={() => set(t.id, s)} className={ghost}>Mark {s}</button>)}</p></div>)}</State></>;
}

export function Announcements() {
  const { run, overlay } = useHold();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [note, setNote] = useState('');
  const q = useQuery(async () => (await supabase.from('announcements').select('id,title,body,active,created_at').order('created_at', { ascending: false }).limit(30)) as { data: { id: string; title: string; body: string; active: boolean; created_at: string }[] | null; error: { message: string } | null });
  const post = async (e: FormEvent) => {
    e.preventDefault();
    const { error } = await run('Publishing', async () => await supabase.from('announcements').insert({ title: title.trim(), body: body.trim() }));
    setNote(error ? error.message : 'Published.'); if (!error) { setTitle(''); setBody(''); q.reload(); }
  };
  const toggle = async (id: string, active: boolean) => { const { error } = await run('Saving', async () => await supabase.from('announcements').update({ active: !active }).eq('id', id)); if (!error) q.reload(); };
  return (
    <>
      {overlay}
      <form onSubmit={post} className="av-card rounded-2xl p-3 space-y-2"><input aria-label="Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className={field} /><textarea aria-label="Message" value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder="Message to customers" className={field} /><button className={btn}>Publish</button>{note && <p role="status" className="text-xs text-[#C8D2E1]">{note}</p>}</form>
      <State loading={q.loading} error={q.error} retry={q.reload} empty={q.data && !q.data.length ? 'No announcements yet.' : undefined}>{q.data?.map((a) => <div key={a.id} className="av-card rounded-xl p-3 text-xs space-y-1"><p className="flex justify-between"><b>{a.title}</b><Pill text={a.active ? 'live' : 'hidden'} good={a.active} /></p><p className="text-[#C8D2E1]">{a.body}</p><button type="button" onClick={() => toggle(a.id, a.active)} className={ghost}>{a.active ? 'Hide' : 'Show'}</button></div>)}</State>
      <p className="text-[11px] text-[#8493AA]">Customer-side display of announcements is not built yet.</p>
    </>
  );
}

export function AuditLogs() {
  const q = useQuery(async () => (await supabase.from('audit_logs').select('id,actor_email,action,resource_type,status,details,created_at').order('created_at', { ascending: false }).limit(100)) as { data: { id: string; actor_email: string | null; action: string; resource_type: string; status: string; details: Record<string, unknown> | null; created_at: string }[] | null; error: { message: string } | null });
  return <State loading={q.loading} error={q.error} retry={q.reload} empty={q.data && !q.data.length ? 'No audit events yet.' : undefined}>{q.data?.map((a) => <div key={a.id} className="av-card rounded-xl p-3 text-xs"><p className="flex justify-between"><b>{a.action}</b><Pill text={a.status} good={a.status === 'SUCCESS'} /></p><p className="text-[#8493AA] truncate">{a.actor_email ?? 'system'} · {a.resource_type} · {when(a.created_at)}</p>{a.details && <p className="text-[#C8D2E1] break-all">{JSON.stringify(a.details).slice(0, 160)}</p>}</div>)}</State>;
}

export function AuthSettings() { return <><PasskeyManager /><TwoFactorCard /></>; }

export function Reports() {
  const [note, setNote] = useState('');
  const run = async (name: string, table: string, cols: string) => {
    setNote('Preparing…');
    const { data, error } = await supabase.from(table).select(cols).order('created_at', { ascending: false }).limit(5000);
    if (error) return setNote(error.message);
    if (!data?.length) return setNote('Nothing to export yet.');
    downloadCsv(`${name}-${new Date().toISOString().slice(0, 10)}.csv`, data as unknown as Record<string, unknown>[]); setNote(`${data.length} rows exported (latest 5,000 at most).`);
  };
  return (
    <>
      {([['Transactions', 'transactions', 'reference,service_category,service_provider,target_account,amount,status,created_at'], ['Customers', 'profiles', 'email,full_name,phone,state,role,status,created_at'], ['Wallet ledger', 'wallet_ledger', 'reference,entry_type,direction,amount,balance_after,reason,created_at'], ['Audit logs', 'audit_logs', 'actor_email,action,resource_type,status,created_at']] as const).map(([label, table, cols]) => (
        <button key={table} type="button" onClick={() => run(label.toLowerCase().replace(' ', '-'), table, cols)} className="av-card av-press w-full rounded-xl p-3 text-sm font-bold flex items-center gap-2"><Download className="w-4 h-4 text-[#21D4F3]" />Export {label} (CSV)</button>))}
      {note && <p role="status" className="text-xs text-[#C8D2E1]">{note}</p>}
      <Awaiting title="Charts and analytics" needs="Real transaction volume is needed first. Charts will be built on the exported data once services are live." />
    </>
  );
}

const TABLES = ['profiles', 'transactions', 'wallet_ledger', 'services_catalog', 'support_tickets', 'announcements', 'provider_configs', 'webhook_events', 'audit_logs', 'biometric_credentials'];
export function Diagnostics() {
  const q = useQuery(async () => {
    const rows = await Promise.all(TABLES.map(async (t) => { const s = performance.now(); const { count, error } = await supabase.from(t).select('id', { count: 'exact', head: true }); return { t, count, ms: Math.round(performance.now() - s), error: error?.message ?? '' }; }));
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    return { data: { rows, aal: aal?.currentLevel ?? 'unknown' }, error: null };
  });
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '';
  return (
    <>
      <State loading={q.loading} error={q.error} retry={q.reload}>
        <Panel title="Database access (this session)">{q.data?.rows.map((r) => <p key={r.t} className="flex justify-between text-xs"><span>{r.t}</span><span className={r.error ? 'text-rose-300' : 'text-emerald-300'}>{r.error ? 'blocked or missing' : `${r.count ?? 0} rows · ${r.ms} ms`}</span></p>)}</Panel>
        <Panel title="Readiness checklist">{[['Admin session is two-factor (aal2)', q.data?.aal === 'aal2'], ['Supabase URL set by environment variable', Boolean(url)], ['Served over HTTPS or localhost', location.protocol === 'https:' || location.hostname === 'localhost'], ['Core tables reachable', Boolean(q.data?.rows.every((r) => !r.error))]].map(([l, ok]) => <p key={String(l)} className="flex justify-between text-xs"><span>{String(l)}</span><b className={ok ? 'text-emerald-300' : 'text-amber-300'}>{ok ? 'Yes' : 'No'}</b></p>)}</Panel>
      </State>
      <Awaiting title="Background jobs and uptime" needs="Add server-side scheduled jobs (Supabase cron) and a monitoring service. None run today." />
      <Awaiting title="Provider, payment, domain and approvals" needs="VTU provider account and sandbox keys, payment gateway, production domain and redirect URLs, Nigerian legal documents, and KYC approvals from each provider." />
    </>
  );
}
