import { useEffect, useState, type ReactNode } from 'react';
import { RefreshCw, Users, Store, ShieldCheck, Wallet, Activity, AlertTriangle, Clock, LifeBuoy, Plug, Boxes, TrendingUp, UserPlus, Ban } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Awaiting, friendly, naira, useHold, when } from './ui';
import { FingerprintPrompt } from '../FingerprintPrompt';

interface Stats {
  customers: number; agents: number; admins: number; suspended: number; new_today: number; new_7d: number;
  wallet_customers: number; wallet_agents: number; txn_total: number; txn_today: number; txn_pending: number; txn_failed: number; txn_reversed: number;
  volume_today: number; volume_30d: number; tickets_open: number; webhooks_unprocessed: number; providers_live: number; providers_total: number;
  services_active: number; services_total: number;
  series: { day: string; count: number; volume: number }[];
  by_category: { category: string; count: number; volume: number }[];
  top_agents: { name: string; balance: number }[]; generated_at: string;
}
interface Audit { id: string; action: string; actor_email: string | null; status: string; created_at: string }

function Skel({ className }: { className: string }) { return <div className={`av-skel rounded-xl ${className}`} />; }

function Stat({ label, value, icon, go, loading, tone = 'blue' }: { label: string; value: ReactNode; icon: ReactNode; go?: () => void; loading: boolean; tone?: 'blue' | 'cyan' | 'amber' | 'rose' | 'green' }) {
  const ring = { blue: 'text-[#2878FF]', cyan: 'text-[#21D4F3]', amber: 'text-amber-300', rose: 'text-rose-300', green: 'text-emerald-300' }[tone];
  if (loading) return <Skel className="h-[84px]" />;
  const body = <><span className={`mb-1 block ${ring}`}>{icon}</span><p className="text-xl font-black leading-none">{value}</p><p className="mt-1 text-[11px] text-[#8493AA]">{label}</p></>;
  return go ? <button type="button" onClick={go} className="av-card av-press rounded-2xl p-3 text-left">{body}</button> : <div className="av-card rounded-2xl p-3">{body}</div>;
}

export function Overview({ go }: { go: (id: string) => void }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [auto, setAuto] = useState(false);
  const [n, setN] = useState(0);
  const { run, overlay } = useHold();
  const refresh = () => { void run('Refreshing dashboard', async () => { setN((v) => v + 1); return true; }); };

  useEffect(() => {
    let live = true;
    setLoading(true); setError('');
    Promise.all([
      supabase.rpc('admin_dashboard_stats'),
      supabase.from('audit_logs').select('id,action,actor_email,status,created_at').order('created_at', { ascending: false }).limit(6),
    ]).then(([s, a]) => {
      if (!live) return;
      if (s.error) setError(/admin_dashboard_stats|function/i.test(s.error.message) ? 'Run migration 004 (AVENZA-MIGRATION_004_admin_dashboard.sql) in the Supabase SQL editor.' : friendly(s.error.message));
      else setStats(s.data as Stats);
      setAudit((a.data as Audit[] | null) ?? []);
      setLoading(false);
    }).catch(() => { if (live) { setError('Network problem. Check your connection and retry.'); setLoading(false); } });
    return () => { live = false; };
  }, [n]);

  useEffect(() => { if (!auto) return; const t = setInterval(() => setN((v) => v + 1), 30000); return () => clearInterval(t); }, [auto]);

  const max = Math.max(1, ...(stats?.series.map((d) => d.count) ?? [1]));
  const initial = loading && !stats;

  return (
    <>
      {overlay}
      <FingerprintPrompt />
      <div className="flex items-center gap-2">
        <p className="flex-1 text-[11px] text-[#8493AA]">{stats ? `Updated ${when(stats.generated_at)}` : 'Live platform monitor'}</p>
        <label className="flex items-center gap-1.5 text-[11px] text-[#C8D2E1]"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />Auto-refresh 30s</label>
        <button type="button" onClick={refresh} aria-label="Refresh" className="av-card w-9 h-9 rounded-xl flex items-center justify-center"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /></button>
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200 space-y-2"><p>{error}</p><button type="button" onClick={() => setN((v) => v + 1)} className="font-bold underline">Retry</button></div>}

      {!error && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Stat loading={initial} label="Customers" value={stats?.customers} icon={<Users className="w-5 h-5" />} go={() => go('customers')} />
            <Stat loading={initial} label="Agents and resellers" value={stats?.agents} icon={<Store className="w-5 h-5" />} go={() => go('agents')} tone="cyan" />
            <Stat loading={initial} label="New today · last 7 days" value={stats ? `${stats.new_today} · ${stats.new_7d}` : ''} icon={<UserPlus className="w-5 h-5" />} tone="green" />
            <Stat loading={initial} label="Suspended accounts" value={stats?.suspended} icon={<Ban className="w-5 h-5" />} go={() => go('status')} tone="rose" />
            <Stat loading={initial} label="Customer wallets" value={stats ? naira(stats.wallet_customers) : ''} icon={<Wallet className="w-5 h-5" />} go={() => go('wallets')} />
            <Stat loading={initial} label="Agent wallets" value={stats ? naira(stats.wallet_agents) : ''} icon={<Wallet className="w-5 h-5" />} go={() => go('wallets')} tone="cyan" />
            <Stat loading={initial} label="Successful volume today" value={stats ? naira(stats.volume_today) : ''} icon={<TrendingUp className="w-5 h-5" />} go={() => go('transactions')} tone="green" />
            <Stat loading={initial} label="Volume, last 30 days" value={stats ? naira(stats.volume_30d) : ''} icon={<Activity className="w-5 h-5" />} />
            <Stat loading={initial} label="Transactions today" value={stats?.txn_today} icon={<Clock className="w-5 h-5" />} go={() => go('transactions')} />
            <Stat loading={initial} label="Pending or processing" value={stats?.txn_pending} icon={<Clock className="w-5 h-5" />} go={() => go('failed')} tone="amber" />
            <Stat loading={initial} label="Failed" value={stats?.txn_failed} icon={<AlertTriangle className="w-5 h-5" />} go={() => go('failed')} tone="rose" />
            <Stat loading={initial} label="Open support tickets" value={stats?.tickets_open} icon={<LifeBuoy className="w-5 h-5" />} go={() => go('support')} tone="amber" />
          </div>

          <section className="av-card rounded-2xl p-3">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#C8D2E1]">Transactions, last 7 days</h2>
            {initial ? <Skel className="h-28" /> : stats && (
              <div className="flex h-28 items-end gap-1.5" role="img" aria-label="Transactions per day for the last seven days">
                {stats.series.map((d) => (
                  <div key={d.day} className="flex flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[10px] text-[#C8D2E1]">{d.count}</span>
                    <div className="w-full rounded-t-md bg-gradient-to-t from-[#123B80] to-[#2878FF]" style={{ height: `${Math.max(4, (d.count / max) * 80)}%` }} />
                    <span className="text-[9px] text-[#8493AA]">{new Date(d.day).toLocaleDateString('en-NG', { weekday: 'short' })}</span>
                  </div>))}
              </div>)}
            {stats && stats.txn_total === 0 && <p className="mt-2 text-[11px] text-[#8493AA]">No transactions yet. The chart fills in when customers start buying.</p>}
          </section>

          <section className="av-card rounded-2xl p-3 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#C8D2E1]">Services, last 30 days</h2>
            {initial ? <Skel className="h-20" /> : stats?.by_category.length ? stats.by_category.map((c) => (
              <div key={c.category} className="text-xs"><div className="flex justify-between"><span className="capitalize">{c.category.replace('_', ' ')}</span><span className="text-[#8493AA]">{c.count} · {naira(c.volume)}</span></div><div className="mt-1 h-1.5 rounded bg-[#0b1226]"><div className="h-full rounded bg-[#21D4F3]" style={{ width: `${Math.max(4, (c.count / stats.by_category[0].count) * 100)}%` }} /></div></div>
            )) : <p className="text-[11px] text-[#8493AA]">No service activity yet.</p>}
          </section>

          <div className="grid grid-cols-2 gap-2">
            <Stat loading={initial} label="Providers connected" value={stats ? `${stats.providers_live}/${stats.providers_total}` : ''} icon={<Plug className="w-5 h-5" />} go={() => go('providers')} tone="amber" />
            <Stat loading={initial} label="Services on" value={stats ? `${stats.services_active}/${stats.services_total}` : ''} icon={<Boxes className="w-5 h-5" />} go={() => go('pricing')} />
          </div>

          <section className="av-card rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between"><h2 className="text-xs font-bold uppercase tracking-wider text-[#C8D2E1]">Top agent wallets</h2><ShieldCheck className="w-4 h-4 text-[#21D4F3]" /></div>
            {initial ? <Skel className="h-16" /> : stats?.top_agents.length ? stats.top_agents.map((a, i) => <p key={i} className="flex justify-between text-xs"><span>{a.name}</span><b>{naira(a.balance)}</b></p>) : <p className="text-[11px] text-[#8493AA]">No agents yet. Promote an account in Roles and permissions.</p>}
          </section>

          <section className="av-card rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between"><h2 className="text-xs font-bold uppercase tracking-wider text-[#C8D2E1]">Recent security activity</h2><button type="button" onClick={() => go('audit')} className="text-[11px] font-bold text-[#21D4F3]">View all</button></div>
            {initial ? <Skel className="h-20" /> : audit.length ? audit.map((a) => <p key={a.id} className="flex justify-between gap-2 text-xs"><span className="truncate">{a.action}</span><span className="shrink-0 text-[#8493AA]">{when(a.created_at)}</span></p>) : <p className="text-[11px] text-[#8493AA]">No audit events yet.</p>}
          </section>

          <Awaiting title="Provider and funding monitoring" needs="Provider balances, gateway settlements and API uptime appear here after a provider and payment gateway are connected." />
        </>
      )}
    </>
  );
}
