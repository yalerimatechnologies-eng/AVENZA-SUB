import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { AvenzaLoader } from './AvenzaLoader';

async function verifyCode(factorId: string, code: string) {
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) throw error;
}

function CodeForm({ onSubmit, label }: { onSubmit: (code: string) => Promise<void>; label: string }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await onSubmit(code); } catch (x) { setError((x as Error).message || 'That code did not work.'); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="space-y-2">
      <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} inputMode="numeric" maxLength={6} autoComplete="one-time-code" aria-label="6-digit code" placeholder="000000" className="av-field w-full rounded-xl py-3 text-center text-xl tracking-[0.4em] text-white outline-none" />
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      <button type="submit" disabled={busy || code.length !== 6} className="av-primary w-full rounded-xl py-3 text-sm font-bold">{busy ? 'Checking…' : label}</button>
    </form>
  );
}

/** Settings card: set up or remove an authenticator app. */
export function TwoFactorCard() {
  const [factorId, setFactorId] = useState<string | null>(null);
  const [setup, setSetup] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);

  const refresh = async () => {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) return setNote(error.message);
    setFactorId(data.totp.find((f) => f.status === 'verified')?.id ?? null);
  };
  useEffect(() => { refresh(); }, []);

  const start = async () => {
    setNote('');
    const list = await supabase.auth.mfa.listFactors();
    if (list.error) return setNote(list.error.message);
    // remove half-finished attempts, which would block a new one
    for (const f of list.data.all.filter((f) => f.status !== 'verified')) await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `AVENZA ${Date.now()}` });
    if (error) return setNote(error.message);
    setSetup({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };

  const remove = async () => {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factorId! });
    setConfirming(false);
    if (error) return setNote(error.message);
    setNote('Two-factor authentication removed.');
    await refresh();
  };

  return (
    <section className="av-card rounded-3xl p-4 space-y-3">
      <div className="flex items-center gap-3">
        <ShieldCheck className="w-8 h-8 text-[#25DDF5] shrink-0" />
        <div className="flex-1"><h3 className="text-sm font-bold">Two-factor authentication</h3><p className="text-[11px] text-[#8996AB]">{factorId ? 'On: a code is required at sign-in.' : 'Off. Use an authenticator app.'}</p></div>
        {!factorId && !setup && <button type="button" onClick={start} className="av-primary rounded-xl px-3 py-2 text-xs font-bold">Set up</button>}
        {factorId && !confirming && <button type="button" onClick={() => setConfirming(true)} className="text-xs font-bold text-rose-300 py-2">Remove</button>}
        {confirming && <button type="button" onClick={remove} className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold">Confirm</button>}
      </div>
      {setup && (
        <>
          <p className="text-xs text-[#C8D1DF]">Scan this in your authenticator app, or on this phone copy the key into it. Then enter the 6-digit code.</p>
          <img src={setup.qr} alt="Authenticator QR code" className="w-40 h-40 mx-auto bg-white rounded-xl p-2" />
          <p className="av-field rounded-xl p-2 text-center text-xs font-mono break-all select-all">{setup.secret}</p>
          <CodeForm label="Turn on" onSubmit={async (c) => { await verifyCode(setup.id, c); setSetup(null); setNote('Two-factor authentication is on.'); await refresh(); }} />
        </>
      )}
      {note && <p role="status" className="text-xs text-[#C8D1DF]">{note}</p>}
    </section>
  );
}

/** Blocks the app until an enrolled customer enters their code. */
export function MfaGate({ children, onSignOut }: { children: ReactNode; onSignOut: () => void }) {
  const [status, setStatus] = useState<'checking' | 'ok' | 'code' | 'error'>('checking');
  const [factorId, setFactorId] = useState('');

  const check = async () => {
    setStatus('checking');
    try {
      const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (error) throw error;
      if (data.nextLevel !== 'aal2' || data.currentLevel === 'aal2') return setStatus('ok');
      const factors = await supabase.auth.mfa.listFactors();
      if (factors.error) throw factors.error;
      const totp = factors.data.totp.find((f) => f.status === 'verified');
      if (!totp) throw new Error('No factor');
      setFactorId(totp.id); setStatus('code');
    } catch { setStatus('error'); }
  };
  useEffect(() => { check(); }, []);

  if (status === 'ok') return <>{children}</>;
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6">
      {status === 'checking' && <AvenzaLoader size="lg" message="Checking your security" />}
      {status === 'code' && <div className="w-full max-w-xs space-y-3 text-center"><h1 className="text-lg font-bold">Enter authenticator code</h1><CodeForm label="Verify" onSubmit={async (c) => { await verifyCode(factorId, c); setStatus('ok'); }} /></div>}
      {status === 'error' && <button type="button" onClick={check} className="av-primary rounded-xl px-5 py-3 text-sm font-bold">Couldn't check security. Retry</button>}
      {status !== 'checking' && <button type="button" onClick={onSignOut} className="text-xs text-[#8996AB] py-2">Sign out</button>}
    </div>
  );
}
