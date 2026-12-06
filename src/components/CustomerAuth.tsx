import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { NIGERIAN_STATES, validateNigerianPhone, evaluatePasswordStrength, type NigerianState } from '../types/auth';
import { signInWithCustomerCredentials, signUpCustomer, requestPasswordReset, signInWithGoogleOAuth } from '../lib/auth-service';
import { explainPasskeyFailure, getPasskeyHint, passkeySupported, signInWithPasskey, type SensorState } from '../lib/biometrics';
import { BiometricSensor } from './BiometricSensor';
import { BusyOverlay } from './AvenzaLoader';
import { holdFor } from '../lib/hold';
import { HelpPills } from './SupportFab';

export type AuthScreenMode = 'signin' | 'register' | 'forgot' | 'login' | 'forgot_password';
type Mode = 'signin' | 'register' | 'forgot';

interface Props {
  initialMode?: AuthScreenMode;
  onAuthSuccess?: (user: unknown) => void;
}

const INPUT = 'av-auth-input';

export function CustomerAuth({ initialMode = 'signin', onAuthSuccess }: Props) {
  const [mode, setMode] = useState<Mode>(initialMode === 'login' ? 'signin' : initialMode === 'forgot_password' ? 'forgot' : initialMode);
  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(() => { try { const n = sessionStorage.getItem('avenza_notice') ?? ''; sessionStorage.removeItem('avenza_notice'); return n; } catch { return ''; } });
  const [overlay, setOverlay] = useState('');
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

  const attempt = async (task: () => Promise<(() => void) | void>, message = 'Please wait', hold = true) => {
    setBusy(true); setError(''); setNotice(''); setOverlay(hold ? message : '');
    try { const done = hold ? await holdFor(task) : await task(); if (typeof done === 'function') done(); }
    catch (e) {
      const message = (e as Error)?.message || 'Something went wrong. Please try again.';
      setError(/fetch|network/i.test(message) ? 'No connection. Check your network and try again.' : message);
    } finally { setBusy(false); setOverlay(''); }
  };

  const passkeyLogin = async () => {
    setBusy(true); setError(''); setNotice(''); setSensor('active');
    try {
      const user = await signInWithPasskey();
      setSensor('success'); setOverlay('Signing you in');
      await holdFor(async () => true);
      onAuthSuccess?.(user);
    } catch (e) {
      setSensor('error');
      setError(await explainPasskeyFailure(e));
    } finally { setBusy(false); setOverlay(''); }
  };

  // Once a fingerprint is registered on this device, opening the login screen starts it by itself.
  const autoTried = useRef(false);
  useEffect(() => {
    if (autoTried.current) return;
    autoTried.current = true;
    let skip = false;
    try { skip = sessionStorage.getItem('avenza_no_auto') === '1'; sessionStorage.removeItem('avenza_no_auto'); } catch { /* optional */ }
    if (!skip && initialMode !== 'register' && supported && hasHint) void passkeyLogin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = (e: FormEvent) => {
    e.preventDefault();
    attempt(async () => {
      const { user } = await signInWithCustomerCredentials(identifier.trim(), password);
      return () => onAuthSuccess?.(user);
    }, 'Signing you in');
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
      if (session) return () => onAuthSuccess?.(user);
      return () => {
        setPassword(''); setConfirm(''); setStep(1); setMode('signin'); setIdentifier(email.trim());
        setNotice('Account created. Open the confirmation link sent to your email, then sign in.');
      };
    }, 'Creating your account');
  };

  const reset = (e: FormEvent) => {
    e.preventDefault();
    attempt(async () => {
      await requestPasswordReset(email);
      return () => setNotice('If that email has an account, a reset link is on its way.');
    }, 'Sending your reset link');
  };

  const passwordField = (label: string, value: string, set: (v: string) => void, auto: string) => (
    <div className="relative">
      <input className={`${INPUT} pr-16`} type={show ? 'text' : 'password'} required value={value} autoComplete={auto} aria-label={label} placeholder={label} onChange={(e) => set(e.target.value)} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-3 text-xs font-bold text-[#1648D8]">{show ? 'Hide' : 'Show'}</button>
    </div>
  );

  const submit = (label: string) => (
    <button type="submit" disabled={busy} className="av-auth-btn">{busy ? 'Please wait…' : label}</button>
  );

  const title = mode === 'signin' ? 'Login' : mode === 'register' ? 'Create account' : 'Reset password';

  return (
    <div className="fixed inset-0 z-10 overflow-y-auto av-auth-bg">
      {overlay && <BusyOverlay message={overlay} />}
      <div className="min-h-full w-full max-w-md mx-auto px-4 py-8 flex flex-col justify-center gap-4">
        <div className="av-auth-card px-7 pt-9 pb-8 space-y-5">
          <div className="flex flex-col items-center text-center">
            <img src="/avenza-logo.png" alt="AVENZA logo" className="w-24 h-24 object-contain drop-shadow-[0_8px_10px_rgba(18,59,128,.35)]" />
            <h1 className="mt-3 text-3xl font-black tracking-[0.32em] pl-[0.32em] text-[#070B18]">AVENZA</h1>
            <h2 className="mt-4 text-xl font-extrabold text-[#0b1226]">{title}</h2>
            {mode === 'register' && (
              <div className="mt-2 flex items-center gap-2" aria-label={`Step ${step} of 2`}>
                {[1, 2].map((n) => <span key={n} className={`h-1.5 w-10 rounded-full ${n <= step ? 'bg-[#2878FF]' : 'bg-[#c4cfe0]'}`} />)}
              </div>
            )}
          </div>

          {error && <p role="alert" className="flex gap-2 rounded-xl bg-rose-100 p-2.5 text-xs text-rose-800"><AlertCircle className="w-4 h-4 shrink-0" />{error}</p>}
          {notice && <p role="status" className="flex gap-2 rounded-xl bg-blue-100 p-2.5 text-xs text-[#123B80]"><CheckCircle2 className="w-4 h-4 shrink-0" />{notice}</p>}

          {mode === 'signin' && (
            <form onSubmit={signIn} className="space-y-4">
              <input className={INPUT} required value={identifier} autoComplete="username" aria-label="Email or phone number" placeholder="Email or phone number" onChange={(e) => setIdentifier(e.target.value)} />
              {passwordField('Password', password, setPassword, 'current-password')}
              {submit('Login')}
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => go('register')} className="av-auth-link">Create account</button>
                <button type="button" onClick={() => go('forgot')} className="av-auth-link">Forgot password?</button>
              </div>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={register} noValidate className="space-y-4">
              {step === 1 ? (
                <>
                  <input className={INPUT} value={fullName} autoComplete="name" aria-label="Full name" placeholder="Full name" onChange={(e) => setFullName(e.target.value)} />
                  <input className={INPUT} type="email" value={email} autoComplete="email" aria-label="Email address" placeholder="Email address" onChange={(e) => setEmail(e.target.value)} />
                  <input className={INPUT} type="tel" value={phone} autoComplete="tel" aria-label="Nigerian phone number" placeholder="Phone, e.g. 08012345678" onChange={(e) => setPhone(e.target.value)} />
                  <select className={INPUT} value={state} aria-label="State" onChange={(e) => setState(e.target.value as NigerianState)}>
                    {NIGERIAN_STATES.map((st) => <option key={st.value} value={st.value}>{st.label}</option>)}
                  </select>
                  {submit('Continue')}
                </>
              ) : (
                <>
                  {passwordField('Password (8+ characters)', password, setPassword, 'new-password')}
                  {password && <p className="text-[11px] text-[#4a5870]">Strength: <b className="text-[#0b1226]">{strength.label}</b></p>}
                  {passwordField('Confirm password', confirm, setConfirm, 'new-password')}
                  <label className="flex gap-2 text-[11px] leading-snug text-[#4a5870]"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" /><span>I agree that AVENZA may use my name, phone number and email to create and run my account, as set out in the Nigeria Data Protection Act. I can withdraw this by contacting support.</span></label>
                  {submit('Create account')}
                  <button type="button" onClick={() => { setStep(1); setError(''); }} className="mx-auto flex items-center gap-1 av-auth-link"><ArrowLeft className="w-3.5 h-3.5" />Back</button>
                </>
              )}
              {step === 1 && <p className="text-center text-[13px] text-[#4a5870]">Already registered? <button type="button" onClick={() => go('signin')} className="av-auth-link">Login</button></p>}
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={reset} className="space-y-4">
              <input className={INPUT} type="email" required value={email} aria-label="Email address" placeholder="Email address" onChange={(e) => setEmail(e.target.value)} />
              {submit('Send reset link')}
              <button type="button" onClick={() => go('signin')} className="mx-auto block av-auth-link">Back to login</button>
            </form>
          )}

          {mode !== 'forgot' && (
            <div className="space-y-2 border-t border-[#c4cfe0] pt-4">
              <div className="flex items-center justify-center gap-5">
                <button type="button" disabled={busy} onClick={() => attempt(signInWithGoogleOAuth, 'Opening Google', false)} aria-label="Continue with Google" className="av-round av-press disabled:opacity-50">
                  <svg className="h-6 w-6" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                </button>
                {mode === 'signin' && (
                  <button type="button" onClick={passkeyLogin} disabled={busy || !supported} aria-label="Sign in with fingerprint" className="av-round av-press !bg-[#0b1a3a] !border-[#123B80] disabled:opacity-40">
                    <BiometricSensor state={sensor} size={56} />
                  </button>
                )}
              </div>
              {mode === 'signin' && (
                <p className="text-center text-[11px] text-[#4a5870]">
                  {!supported ? 'Fingerprint is not available in this browser' : sensor === 'active' ? 'Place your finger on the sensor' : sensor === 'success' ? 'Verified' : sensor === 'error' ? 'Not verified. Tap to try again' : hasHint ? 'Tap the sensor to sign in' : 'Fingerprint: sign in once, then turn it on in Settings'}
                </p>
              )}
            </div>
          )}
        </div>

        <HelpPills />
      </div>
    </div>
  );
}

export default CustomerAuth;
