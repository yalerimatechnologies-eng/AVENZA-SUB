import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ShieldCheck, AlertTriangle, Smartphone, ArrowLeft, Lock, Timer } from 'lucide-react';
import { supabase, SUPER_ADMIN_EMAIL } from '../lib/supabase';
import { explainPasskeyFailure, getPasskeyHint, passkeySupported, signInWithPasskey, type SensorState } from '../lib/biometrics';
import { BiometricSensor } from './BiometricSensor';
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
          className="av-auth-input !px-0 h-14 w-full min-w-0 text-center !text-xl font-black" />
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
  const [info] = useState(() => { try { const n = sessionStorage.getItem('avenza_notice') ?? ''; sessionStorage.removeItem('avenza_notice'); return n; } catch { return ''; } });

  const [sensor, setSensor] = useState<SensorState>('idle');
  const supported = passkeySupported();
  const hasHint = Boolean(getPasskeyHint());

  /** After the password or fingerprint is accepted: ask for the authenticator code, or let the admin in to set it up. */
  const afterPrimary = async (user: unknown) => {
    const { data: f, error: fe } = await supabase.auth.mfa.listFactors();
    if (fe) throw fe;
    const totp = f?.totp?.find((x) => x.status === 'verified');
    if (totp) { setFactorId(totp.id); setStep('code'); return; }
    setOverlay('Signing you in'); await holdFor(async () => true);
    onAdminAuthenticated?.(user);
  };

  const fingerprint = async () => {
    setError(''); setBusy(true); setSensor('active');
    try {
      const user = await signInWithPasskey();
      if (user.email?.toLowerCase() !== SUPER_ADMIN_EMAIL.toLowerCase()) { await supabase.auth.signOut(); throw new Error('This fingerprint is not registered to the Super Administrator.'); }
      setSensor('success');
      await afterPrimary(user);
    } catch (x) { setSensor('error'); setError((x as Error).message?.startsWith('This fingerprint') ? (x as Error).message : await explainPasskeyFailure(x)); }
    finally { setBusy(false); setOverlay(''); }
  };

  const autoTried = useRef(false);
  useEffect(() => {
    if (autoTried.current) return;
    autoTried.current = true;
    let skip = false;
    try { skip = sessionStorage.getItem('avenza_no_auto') === '1'; sessionStorage.removeItem('avenza_no_auto'); } catch { /* optional */ }
    if (!skip && supported && hasHint) void fingerprint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const { data, error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (err) throw new Error('Sign-in failed. Check the email and password.');
      if (data.user?.email?.toLowerCase() !== SUPER_ADMIN_EMAIL.toLowerCase()) { await supabase.auth.signOut(); throw new Error('This account is not a Super Administrator.'); }
      await afterPrimary(data.user);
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
    <div className="fixed inset-0 z-10 overflow-y-auto av-auth-bg">
      {overlay && <BusyOverlay message={overlay} />}
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-4 px-4 py-8">
        <div className="av-auth-card space-y-5 px-7 pb-8 pt-9">
          <div className="flex flex-col items-center text-center">
            <img src="/avenza-logo.png" alt="AVENZA logo" className="h-24 w-24 object-contain drop-shadow-[0_8px_10px_rgba(18,59,128,.35)]" />
            <h1 className="mt-3 pl-[0.32em] text-3xl font-black tracking-[0.32em] text-[#070B18]">AVENZA</h1>
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#0b1a3a] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#21D4F3]"><ShieldCheck className="h-3.5 w-3.5" />Super Administrator</span>
            <ol className="mt-3 flex items-center gap-2 text-[11px] text-[#4a5870]" aria-label="Progress">
              <li className={`flex items-center gap-1 ${step === 'credentials' ? 'font-bold text-[#0b1226]' : ''}`}><Lock className="h-3.5 w-3.5" />Password</li>
              <li aria-hidden="true">›</li>
              <li className={`flex items-center gap-1 ${step === 'code' ? 'font-bold text-[#0b1226]' : ''}`}><Smartphone className="h-3.5 w-3.5" />Authenticator</li>
            </ol>
          </div>

          {info && !error && <p role="status" className="flex gap-2 rounded-xl bg-blue-100 p-2.5 text-xs text-[#123B80]"><Timer className="h-4 w-4 shrink-0" />{info}</p>}
          {error && <p role="alert" className="flex gap-2 rounded-xl bg-rose-100 p-2.5 text-xs text-rose-800"><AlertTriangle className="h-4 w-4 shrink-0" />{error}</p>}

          {step === 'credentials' ? (
            <form onSubmit={signIn} className="space-y-4">
              <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Administrator email" placeholder="Administrator email" className="av-auth-input" />
              <div className="relative">
                <input type={show ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Password" placeholder="Password" className="av-auth-input pr-16" />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-3 text-xs font-bold text-[#1648D8]">{show ? 'Hide' : 'Show'}</button>
              </div>
              <button disabled={busy} className="av-auth-btn">{busy ? 'Checking…' : 'Continue'}</button>
              <div className="flex flex-col items-center gap-2 border-t border-[#c4cfe0] pt-4">
                <button type="button" onClick={fingerprint} disabled={busy || !supported} aria-label="Sign in with fingerprint" className="av-round av-press !bg-[#0b1a3a] !border-[#123B80] disabled:opacity-40"><BiometricSensor state={sensor} size={56} /></button>
                <p className="text-center text-[11px] text-[#4a5870]">{!supported ? 'Fingerprint is not available in this browser' : sensor === 'active' ? 'Place your finger on the sensor' : hasHint ? 'Tap the sensor to sign in. Your authenticator code is still asked next.' : 'Fingerprint: sign in once, then register it under Security'}</p>
              </div>
            </form>
          ) : (
            <form onSubmit={verify} className="space-y-4">
              <p className="text-center text-xs text-[#4a5870]">Open your authenticator app and enter the 6-digit code for AVENZA. It submits by itself.</p>
              <OtpBoxes value={code} onChange={setCode} disabled={busy} />
              <button disabled={busy || code.length !== 6} className="av-auth-btn">{busy ? 'Verifying…' : 'Unlock dashboard'}</button>
              <button type="button" onClick={back} className="mx-auto flex items-center gap-1 av-auth-link"><ArrowLeft className="h-3.5 w-3.5" />Use a different account</button>
            </form>
          )}

          <p className="text-center text-[11px] text-[#4a5870]">First time? Sign in with your password, then turn on your authenticator app on the next screen.</p>
        </div>
      </div>
    </div>
  );
};

export default SuperAdminAuth;
