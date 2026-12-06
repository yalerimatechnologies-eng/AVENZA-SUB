import { useState, type FormEvent, type ReactNode } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, MapPin, Phone, User } from 'lucide-react';
import { NIGERIAN_STATES, validateNigerianPhone, evaluatePasswordStrength, type NigerianState } from '../types/auth';
import { signInWithCustomerCredentials, signUpCustomer, requestPasswordReset, signInWithGoogleOAuth } from '../lib/auth-service';
import { describePasskeyError, getPasskeyHint, passkeySupported, signInWithPasskey, type SensorState } from '../lib/biometrics';
import { BiometricSensor } from './BiometricSensor';
import { AvenzaLoader } from './AvenzaLoader';
import { SupportFab, WhatsAppRow } from './SupportFab';

export type AuthScreenMode = 'signin' | 'register' | 'forgot' | 'login' | 'forgot_password';
type Mode = 'signin' | 'register' | 'forgot';

interface Props {
  initialMode?: AuthScreenMode;
  onAuthSuccess?: (user: unknown) => void;
}

function Field({ label, icon: Icon, children }: { label: string; icon: typeof User; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[11px] font-semibold text-[#C8D1DF] mb-1">{label}</span>
      <span className="av-field flex items-center gap-2 rounded-xl px-3">
        <Icon className="w-4 h-4 text-[#8996AB] shrink-0" />
        {children}
      </span>
    </label>
  );
}

const INPUT = 'flex-1 min-w-0 bg-transparent py-3 text-sm text-white placeholder-[#5E6C86] outline-none';

export function CustomerAuth({ initialMode = 'signin', onAuthSuccess }: Props) {
  const [mode, setMode] = useState<Mode>(initialMode === 'login' ? 'signin' : initialMode === 'forgot_password' ? 'forgot' : initialMode);
  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sensor, setSensor] = useState<SensorState>('idle');
  const [identifier, setIdentifier] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [state, setState] = useState<NigerianState>('Lagos');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [agree, setAgree] = useState(false);

  const supported = passkeySupported();
  const hasHint = Boolean(getPasskeyHint());
  const strength = evaluatePasswordStrength(password);

  const go = (m: Mode) => { setMode(m); setStep(1); setError(''); setNotice(''); setPassword(''); setConfirm(''); };

  const attempt = async (task: () => Promise<void>) => {
    setBusy(true); setError(''); setNotice('');
    try { await task(); }
    catch (e) {
      const message = (e as Error)?.message || 'Something went wrong. Please try again.';
      setError(/fetch|network/i.test(message) ? 'No connection. Check your network and try again.' : message);
    } finally { setBusy(false); }
  };

  const passkeyLogin = async () => {
    setBusy(true); setError(''); setNotice(''); setSensor('active');
    try {
      const user = await signInWithPasskey();
      setSensor('success');
      onAuthSuccess?.(user);
    } catch (e) {
      setSensor('error');
      setError(describePasskeyError(e));
    } finally { setBusy(false); }
  };

  const signIn = (e: FormEvent) => {
    e.preventDefault();
    attempt(async () => {
      const { user } = await signInWithCustomerCredentials(identifier.trim(), password);
      onAuthSuccess?.(user);
    });
  };

  const nextStep = () => {
    if (fullName.trim().length < 3) return setError('Enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter a valid email address.');
    const result = validateNigerianPhone(phone);
    if (!result.isValid) return setError(result.message || 'Enter a valid Nigerian phone number.');
    setError(''); setStep(2);
  };

  const register = (e: FormEvent) => {
    e.preventDefault();
    if (step === 1) return nextStep();
    if (password.length < 8) return setError('Use at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    if (!agree) return setError('Please tick the box to agree before creating your account.');
    attempt(async () => {
      const { user, session } = await signUpCustomer({
        email: email.trim(), password, fullName: fullName.trim(),
        phone: validateNigerianPhone(phone).formatted, state, accountTier: 'starter',
      });
      if (user?.identities && user.identities.length === 0) throw new Error('An account with this email already exists. Please sign in.');
      if (session) return onAuthSuccess?.(user);
      setPassword(''); setConfirm(''); setStep(1); setMode('signin'); setIdentifier(email.trim());
      setNotice('Account created. Open the confirmation link sent to your email, then sign in.');
    });
  };

  const reset = (e: FormEvent) => {
    e.preventDefault();
    attempt(async () => {
      await requestPasswordReset(email);
      setNotice('If that email has an account, a reset link is on its way.');
    });
  };

  const passwordField = (label: string, value: string, set: (v: string) => void, auto: string) => (
    <Field label={label} icon={Lock}>
      <input className={INPUT} type={show ? 'text' : 'password'} required value={value} autoComplete={auto} onChange={(e) => set(e.target.value)} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="p-2 -mr-2 text-[#C8D1DF]">
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </Field>
  );

  const submit = (label: string) => (
    <button type="submit" disabled={busy} className="av-primary w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2">
      {busy ? 'Please wait…' : label}{!busy && <ArrowRight className="w-4 h-4" />}
    </button>
  );

  return (
    <div className="w-full max-w-sm mx-auto space-y-3 pb-16">
      <header className="flex items-center gap-3 px-1">
        <img src="/avenza-logo.png" alt="AVENZA logo" className="w-14 h-14 object-contain" />
        <div>
          <h1 className="text-2xl font-black tracking-wide av-silver-text">AVENZA</h1>
          <p className="text-[11px] text-[#8996AB]">Airtime, data and bills in one place</p>
        </div>
      </header>

      <div className="av-panel rounded-3xl p-4 space-y-3">
        {mode !== 'forgot' && (
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#080D1A]">
            {(['signin', 'register'] as const).map((m) => (
              <button key={m} type="button" onClick={() => go(m)} aria-pressed={mode === m}
                className={`py-2 rounded-lg text-xs font-bold ${mode === m ? 'av-pearl text-[#080D1A]' : 'text-[#8996AB]'}`}>
                {m === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>
        )}

        {error && <p role="alert" className="flex gap-2 text-xs text-rose-200 bg-rose-500/10 rounded-xl p-2.5"><AlertCircle className="w-4 h-4 shrink-0" />{error}</p>}
        {notice && <p role="status" className="flex gap-2 text-xs text-white bg-[#287BFF]/20 rounded-xl p-2.5"><CheckCircle2 className="w-4 h-4 shrink-0 text-[#25DDF5]" />{notice}</p>}

        {mode === 'signin' && (
          <>
            <form onSubmit={signIn} className="space-y-3">
              <Field label="Email or Nigerian phone number" icon={User}>
                <input className={INPUT} required value={identifier} autoComplete="username" onChange={(e) => setIdentifier(e.target.value)} placeholder="name@email.com" />
              </Field>
              {passwordField('Password', password, setPassword, 'current-password')}
              <div className="text-right"><button type="button" onClick={() => go('forgot')} className="text-xs text-[#25DDF5] py-1">Forgot password?</button></div>
              {submit('Sign In')}
            </form>
          </>
        )}

        {mode === 'register' && (
          <form onSubmit={register} noValidate className="space-y-3">
            <div className="flex items-center gap-2 text-[11px] text-[#C8D1DF]">
              <span>Step {step} of 2</span>
              <span className="flex-1 h-1 rounded bg-[#080D1A] overflow-hidden"><span className="block h-full bg-gradient-to-r from-[#287BFF] to-[#25DDF5] transition-all" style={{ width: step === 1 ? '50%' : '100%' }} /></span>
            </div>
            {step === 1 ? (
              <>
                <Field label="Full name" icon={User}><input className={INPUT} value={fullName} autoComplete="name" onChange={(e) => setFullName(e.target.value)} /></Field>
                <Field label="Email address" icon={Mail}><input className={INPUT} type="email" value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} /></Field>
                <Field label="Nigerian phone number" icon={Phone}><input className={INPUT} type="tel" value={phone} autoComplete="tel" placeholder="08012345678" onChange={(e) => setPhone(e.target.value)} /></Field>
                <Field label="State" icon={MapPin}>
                  <select className={INPUT} value={state} onChange={(e) => setState(e.target.value as NigerianState)}>
                    {NIGERIAN_STATES.map((s) => <option key={s.value} value={s.value} className="bg-[#102448]">{s.label}</option>)}
                  </select>
                </Field>
                {submit('Continue')}
              </>
            ) : (
              <>
                {passwordField('Password (8 or more characters)', password, setPassword, 'new-password')}
                {password && <p className="text-[11px] text-[#C8D1DF]">Strength: <b className="text-white">{strength.label}</b>. Mix capitals, numbers and symbols.</p>}
                {passwordField('Confirm password', confirm, setConfirm, 'new-password')}
                <label className="flex gap-2 text-[11px] text-[#C8D1DF] leading-snug"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 w-4 h-4 shrink-0" /><span>I agree that AVENZA may collect and use my name, phone number and email to create and run my account, as set out in the Nigeria Data Protection Act. I can withdraw this at any time by contacting support.</span></label>
                {submit('Create account')}
                <button type="button" onClick={() => { setStep(1); setError(''); }} className="w-full flex items-center justify-center gap-1 text-xs text-[#8996AB] py-1"><ArrowLeft className="w-3.5 h-3.5" />Back</button>
              </>
            )}
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={reset} className="space-y-3">
            <h2 className="text-sm font-bold text-white">Reset your password</h2>
            <Field label="Email address" icon={Mail}><input className={INPUT} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            {submit('Send reset link')}
            <button type="button" onClick={() => go('signin')} className="w-full text-xs text-[#8996AB] py-1">Back to sign in</button>
          </form>
        )}

        {mode !== 'forgot' && (
          <div className="flex items-center gap-3">
            <span className="flex-1 h-px bg-[#C8D1DF]/15" />
            <button type="button" disabled={busy} onClick={() => attempt(signInWithGoogleOAuth)} aria-label="Continue with Google" className="av-press w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-[0_3px_0_#8996AB] disabled:opacity-50">
              <svg className="w-6 h-6" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
            </button>
            <span className="flex-1 h-px bg-[#C8D1DF]/15" />
          </div>
        )}
        {mode === 'signin' && (
          <div className="flex flex-col items-center gap-1 pt-2 border-t border-[#C8D1DF]/15">
            <button type="button" onClick={passkeyLogin} disabled={busy || !supported} aria-label="Sign in with fingerprint" className="av-scan av-press disabled:opacity-40">
              <BiometricSensor state={sensor} size={92} />
            </button>
            <p className="text-xs font-bold text-white">{!supported ? 'Fingerprint not available in this browser' : sensor === 'active' ? 'Place your finger on the sensor' : sensor === 'success' ? 'Verified' : sensor === 'error' ? 'Not verified. Tap to try again' : 'Tap to sign in with fingerprint'}</p>
            {supported && !hasHint && <p className="text-[11px] text-[#8996AB] text-center">First time? Sign in, tap your profile icon and enable it once.</p>}
          </div>
        )}
        {busy && sensor !== 'active' && <AvenzaLoader size="sm" />}
      </div>
      <WhatsAppRow />
      <p className="text-center text-[10px] text-[#8996AB] px-4">Your details are used only to run your AVENZA account. Never share your password or codes with anyone.</p>
      <SupportFab />
    </div>
  );
}

export default CustomerAuth;
