import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ShieldCheck, Lock, Mail, Eye, EyeOff, ArrowRight, AlertTriangle, RefreshCw, Smartphone, ArrowLeft } from 'lucide-react';
import { supabase, SUPER_ADMIN_EMAIL } from '../lib/supabase';
import { BusyOverlay } from './AvenzaLoader';
import { holdFor } from '../lib/hold';

interface Props { onAdminAuthenticated?: (adminSession: unknown) => void }

function OtpBoxes({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { refs.current[0]?.focus(); }, []);
  const set = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, '');
    if (!d) { onChange(value.slice(0, i) + value.slice(i + 1)); return; }
    const next = (value.slice(0, i) + d + value.slice(i + 1)).slice(0, 6);
    onChange(next);
    refs.current[Math.min(i + d.length, 5)]?.focus();
  };
  return (
    <div className="flex justify-between gap-2" role="group" aria-label="Six digit authenticator code">
      {Array.from({ length: 6 }, (_, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el; }} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={6} disabled={disabled}
          aria-label={`Digit ${i + 1}`} value={value[i] ?? ''} onChange={(e) => set(i, e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Backspace' && !value[i] && i > 0) refs.current[i - 1]?.focus(); }}
          onPaste={(e) => { e.preventDefault(); const d = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6); onChange(d); refs.current[Math.min(d.length, 5)]?.focus(); }}
          className="av-field h-14 w-full min-w-0 rounded-xl text-center text-xl font-black outline-none focus:ring-2 focus:ring-[#2878FF]" />
      ))}
    </div>
  );
}

export const SuperAdminAuth = ({ onAdminAuthenticated }: Props) => {
  const [step, setStep] = useState<'credentials' | 'code'>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [code, setCode] = useState('');
  const [factorId, setFactorId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [overlay, setOverlay] = useState('');

  const signIn = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const { data, error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (err) throw new Error('Sign-in failed. Check the email and password.');
      if (data.user?.email?.toLowerCase() !== SUPER_ADMIN_EMAIL.toLowerCase()) { await supabase.auth.signOut(); throw new Error('This account is not a Super Administrator.'); }
      const { data: f, error: fe } = await supabase.auth.mfa.listFactors();
      if (fe) throw fe;
      const totp = f?.totp?.find((x) => x.status === 'verified');
      if (totp) { setFactorId(totp.id); setStep('code'); } else { setOverlay('Signing you in'); await holdFor(async () => true); onAdminAuthenticated?.(data.user); }
    } catch (x) { setError((x as Error).message || 'Sign-in failed.'); } finally { setBusy(false); setOverlay(''); }
  };

  const verify = async (e?: FormEvent) => {
    e?.preventDefault();
    if (code.length !== 6 || busy) return;
    setError(''); setBusy(true);
    try {
      const { data: ch, error: ce } = await supabase.auth.mfa.challenge({ factorId });
      if (ce) throw ce;
      const { data, error: ve } = await supabase.auth.mfa.verify({ factorId, challengeId: ch.id, code });
      if (ve) throw new Error('That code is wrong or expired. Use the newest code from your app.');
      setOverlay('Unlocking dashboard'); await holdFor(async () => true);
      onAdminAuthenticated?.(data.user);
    } catch (x) { setError((x as Error).message || 'Verification failed.'); setCode(''); } finally { setBusy(false); setOverlay(''); }
  };

  useEffect(() => { if (code.length === 6) verify(); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  const back = async () => { await supabase.auth.signOut(); setStep('credentials'); setCode(''); setPassword(''); setError(''); };

  return (
    <div className="w-full max-w-md mx-auto">
      {overlay && <BusyOverlay message={overlay} />}
      <div className="av-card rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          <img src="/avenza-logo.png" alt="AVENZA" className="h-14 w-14" />
          <span className="rounded-full border border-[#21D4F3]/40 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#21D4F3]">Restricted operations</span>
          <h1 className="text-2xl font-black text-white">Super Administrator</h1>
          <ol className="flex items-center gap-2 text-[11px] text-[#8493AA]" aria-label="Progress">
            <li className={`flex items-center gap-1 ${step === 'credentials' ? 'font-bold text-white' : ''}`}><Lock className="h-3.5 w-3.5" />Password</li>
            <li aria-hidden="true">›</li>
            <li className={`flex items-center gap-1 ${step === 'code' ? 'font-bold text-white' : ''}`}><Smartphone className="h-3.5 w-3.5" />Authenticator</li>
          </ol>
        </div>

        {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}

        {step === 'credentials' ? (
          <form onSubmit={signIn} className="space-y-3">
            <label className="av-field flex items-center gap-2 rounded-xl px-3"><Mail className="h-4 w-4 text-[#8493AA]" /><input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Administrator email" placeholder="Administrator email" className="min-w-0 flex-1 bg-transparent py-3.5 text-sm outline-none" /></label>
            <label className="av-field flex items-center gap-2 rounded-xl px-3"><Lock className="h-4 w-4 text-[#8493AA]" /><input type={show ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Password" placeholder="Password" className="min-w-0 flex-1 bg-transparent py-3.5 text-sm outline-none" /><button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="p-1 text-[#8493AA]">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></label>
            <button disabled={busy} className="av-primary flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold disabled:opacity-60">{busy ? <><RefreshCw className="h-4 w-4 animate-spin" />Checking</> : <>Continue<ArrowRight className="h-4 w-4" /></>}</button>
          </form>
        ) : (
          <form onSubmit={verify} className="space-y-4">
            <p className="text-center text-xs text-[#C8D2E1]">Open your authenticator app and enter the 6-digit code for AVENZA. It submits by itself.</p>
            <OtpBoxes value={code} onChange={setCode} disabled={busy} />
            <button disabled={busy || code.length !== 6} className="av-primary flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold disabled:opacity-50">{busy ? <><RefreshCw className="h-4 w-4 animate-spin" />Verifying</> : <>Unlock dashboard<ShieldCheck className="h-4 w-4" /></>}</button>
            <button type="button" onClick={back} className="mx-auto flex items-center gap-1 text-xs text-[#8493AA]"><ArrowLeft className="h-3.5 w-3.5" />Use a different account</button>
          </form>
        )}

        <p className="text-center text-[10px] text-[#8493AA]">First time? Sign in with your password, then turn on your authenticator app on the next screen.</p>
      </div>
    </div>
  );
};

export default SuperAdminAuth;
