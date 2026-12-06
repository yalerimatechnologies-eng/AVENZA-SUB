import { useEffect, useState, type ReactNode } from 'react';
import { Hourglass } from 'lucide-react';
import { BusyOverlay } from '../AvenzaLoader';
import { holdFor } from '../../lib/hold';

export interface QueryResult<T> { data: T | null; error: { message: string } | null }

export function friendly(message: string): string {
  if (/does not exist|schema cache|relation/i.test(message)) return 'This table is not in your database yet. Apply the latest Supabase migration files.';
  if (/permission denied|not authorised|row-level|42501/i.test(message)) return 'Access denied. Sign in as the Super Administrator with two-factor and make sure the migrations are applied.';
  if (/fetch|network/i.test(message)) return 'Network problem. Check your connection and retry.';
  return message;
}

export function useQuery<T>(fn: () => PromiseLike<QueryResult<T>>, deps: unknown[] = []) {
  const [state, setState] = useState<{ data: T | null; error: string; loading: boolean }>({ data: null, error: '', loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    Promise.resolve(fn()).then((r) => { if (live) setState({ data: r.data, error: r.error ? friendly(r.error.message) : '', loading: false }); })
      .catch(() => { if (live) setState({ data: null, error: 'Network problem. Check your connection and retry.', loading: false }); });
    return () => { live = false; };
  }, [n, ...deps]);
  return { ...state, reload: () => setN((v) => v + 1) };
}

export const naira = (n: number) => '₦' + Number(n).toLocaleString('en-NG', { minimumFractionDigits: 2 });
export const when = (s: string) => new Date(s).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });

export function Panel({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return <section className="av-card rounded-2xl p-3 space-y-2">{(title || action) && <div className="flex items-center justify-between gap-2">{title && <h2 className="text-xs font-bold uppercase tracking-wider text-[#C8D2E1]">{title}</h2>}{action}</div>}{children}</section>;
}

export function State({ loading, error, retry, empty, children }: { loading: boolean; error: string; retry: () => void; empty?: string; children: ReactNode }) {
  if (loading) return <div className="space-y-2" role="status" aria-label="Loading">{[0, 1, 2].map((i) => <div key={i} className="av-skel h-14 rounded-xl" />)}</div>;
  if (error) return <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200 space-y-2"><p>{error}</p><button type="button" onClick={retry} className="font-bold underline">Retry</button></div>;
  if (empty) return <p className="rounded-xl bg-[#0b1226] p-4 text-center text-xs text-[#8493AA]">{empty}</p>;
  return <>{children}</>;
}

export function Awaiting({ title, needs }: { title: string; needs: string }) {
  return (
    <Panel>
      <div className="flex gap-3"><Hourglass className="w-6 h-6 text-[#21D4F3] shrink-0" />
        <div className="space-y-1 text-xs"><p className="text-sm font-bold">{title}: awaiting configuration</p><p className="text-[#C8D2E1]">{needs}</p><p className="text-[#8493AA]">Nothing is simulated here. This screen shows real data once the requirement above is met.</p></div>
      </div>
    </Panel>
  );
}

export const btn = 'av-primary rounded-xl px-3 py-2 text-xs font-bold';
export const ghost = 'av-card av-press rounded-xl px-3 py-2 text-xs font-bold';
export const field = 'av-field w-full rounded-xl px-3 py-2.5 text-sm text-white outline-none';

export function Confirm({ title, body, askReason, extra, confirmLabel = 'Confirm', onConfirm, onClose }: { title: string; body: ReactNode; askReason?: boolean; extra?: ReactNode; confirmLabel?: string; onConfirm: (reason: string) => Promise<void>; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    if (askReason && reason.trim().length < 5) return setError('Give a reason of at least 5 characters. It is saved in the audit log.');
    setBusy(true); setError('');
    try { await holdFor(() => onConfirm(reason.trim())); onClose(); } catch (e) { setError(friendly((e as Error).message || 'Failed')); setBusy(false); }
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/70 p-3">
      {busy && <BusyOverlay message="Processing" />}
      <div className="av-panel w-full max-w-sm rounded-3xl p-4 space-y-3">
        <h3 className="font-bold">{title}</h3>
        <div className="text-xs text-[#C8D2E1]">{body}</div>
        {extra}
        {askReason && <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="Reason (saved in the audit log)" aria-label="Reason" className={field} />}
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
        <div className="grid grid-cols-2 gap-2"><button type="button" onClick={onClose} disabled={busy} className={ghost}>Cancel</button><button type="button" onClick={go} disabled={busy} className={btn}>{busy ? 'Working…' : confirmLabel}</button></div>
      </div>
    </div>
  );
}

const safe = (v: unknown) => { const s = v === null || v === undefined ? '' : String(v); return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; };
export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const text = [cols.join(','), ...rows.map((r) => cols.map((c) => `"${safe(r[c]).replace(/"/g, '""')}"`).join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}

/** Runs an action with the full-screen loader. Failures come back at once; successes wait out the loader time. */
export function useHold() {
  const [message, setMessage] = useState('');
  const run = async <T,>(label: string, task: () => Promise<T>): Promise<T> => {
    setMessage(label);
    try { return await holdFor(task); } finally { setMessage(''); }
  };
  return { run, overlay: message ? <BusyOverlay message={message} /> : null };
}
