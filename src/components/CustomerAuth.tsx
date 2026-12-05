import { useState } from 'react';
import type { FormEvent } from 'react';
import { AuthService } from '../lib/auth-service';
import { NIGERIAN_STATES, validateNigerianPhone, evaluatePasswordStrength } from '../types/auth';
import type { CustomerRegistrationPayload } from '../types/auth';
import {
  User,
  Mail,
  Phone,
  Lock,
  KeyRound,
  MapPin,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Briefcase
} from 'lucide-react';

interface CustomerAuthProps {
  initialMode?: 'login' | 'register' | 'forgot_password';
  onAuthSuccess: (user: unknown) => void;
}

function GoogleOfficialIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.275c0-.85-.075-1.675-.215-2.475H12v4.685h6.45c-.28 1.5-1.125 2.775-2.395 3.63v3.015h3.875c2.265-2.085 3.56-5.16 3.56-8.855z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.955-1.075 7.94-2.910l-3.875-3.015c-1.075.72-2.45 1.15-4.065 1.15-3.125 0-5.775-2.11-6.72-4.945H1.275v3.11C3.25 21.305 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28c-.24-.72-.38-1.49-.38-2.28s.14-1.56.38-2.28V6.61H1.275C.465 8.23 0 10.06 0 12s.465 3.77 1.275 5.39l4.005-3.11z"
      />
      <path
        fill="#EA4335"
        d="M12 4.775c1.76 0 3.34.605 4.585 1.795l3.435-3.435C17.95 1.19 15.235 0 12 0 7.31 0 3.25 2.695 1.275 6.61l4.005 3.11c.945-2.835 3.595-4.945 6.72-4.945z"
      />
    </svg>
  );
}

export function CustomerAuth({ initialMode = 'login', onAuthSuccess }: CustomerAuthProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot_password'>(initialMode);
  const [loading, setLoading] = useState<boolean>(false);
  const [googleLoading, setGoogleLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Form states
  const [loginIdentifier, setLoginIdentifier] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [resetEmail, setResetEmail] = useState<string>('');

  const [regData, setRegData] = useState<CustomerRegistrationPayload>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    stateOfResidence: 'LA',
    accountType: 'personal',
    transactionPin: '',
    referralCode: '',
  });
  const [regPassword, setRegPassword] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');

  const passwordStrength = evaluatePasswordStrength(regPassword);

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    const result = await AuthService.signInWithGoogle();
    if (!result.success) {
      setErrorMsg(result.message || 'Google sign-in unavailable.');
      setGoogleLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    const result = await AuthService.signInWithIdentifier(loginIdentifier, loginPassword);
    setLoading(false);

    if (result.success && result.data) {
      onAuthSuccess(result.data);
    } else {
      setErrorMsg(result.message || 'Invalid credentials.');
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!regData.firstName.trim() || !regData.lastName.trim()) {
      setErrorMsg('Please enter your full legal name.');
      return;
    }

    const phoneCheck = validateNigerianPhone(regData.phone);
    if (!phoneCheck.valid) {
      setErrorMsg('Enter a valid Nigerian phone number (e.g. 08012345678).');
      return;
    }

    if (!/^\d{4}$/.test(regData.transactionPin)) {
      setErrorMsg('Transaction PIN must be exactly 4 digits.');
      return;
    }

    if (regData.transactionPin !== confirmPin) {
      setErrorMsg('PIN confirmation does not match.');
      return;
    }

    if (passwordStrength.score < 3) {
      setErrorMsg('Please choose a stronger password with numbers and symbols.');
      return;
    }

    setLoading(true);
    const result = await AuthService.registerCustomer(
      { ...regData, phone: phoneCheck.normalized },
      regPassword
    );
    setLoading(false);

    if (result.success) {
      const authData = result.data as { session?: unknown; user?: unknown };
      if (authData?.session) {
        setSuccessMsg('Account registered successfully! Entering platform...');
        setTimeout(() => onAuthSuccess(authData.user), 1000);
      } else {
        setSuccessMsg(result.message || 'Registration complete! Check your email to confirm.');
      }
    } else {
      setErrorMsg(result.message || 'Registration could not be completed.');
    }
  };

  const handlePasswordReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) {
      setErrorMsg('Please enter your registered email address.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    const result = await AuthService.sendPasswordRecovery(resetEmail);
    setLoading(false);

    if (result.success) {
      setSuccessMsg(result.message || 'Recovery email dispatched.');
    } else {
      setErrorMsg(result.message || 'Unable to send recovery email.');
    }
  };

  return (
    <div className="w-full max-w-sm sm:max-w-md mx-auto my-auto py-4">
      {/* Brand Header */}
      <div className="text-center mb-5">
        <div className="w-14 h-14 mx-auto mb-2.5 rounded-2xl bg-avenza-navy-950 p-2 border border-avenza-silver/20 shadow-glow-blue flex items-center justify-center">
          <img src="/avenza.png" alt="AVENZA" className="max-w-full max-h-full object-contain" />
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
          {mode === 'login' && 'Sign In to AVENZA'}
          {mode === 'register' && 'Create Your Account'}
          {mode === 'forgot_password' && 'Reset Password'}
        </h2>
        <p className="text-[11px] sm:text-xs text-avenza-silver-dim mt-0.5">
          {mode === 'login' && 'Instant Nigerian airtime, data, electricity & bill payments'}
          {mode === 'register' && 'Fast registration with immediate service access'}
          {mode === 'forgot_password' && 'Enter your registered email for reset instructions'}
        </p>
      </div>

      {/* Main 3D Card */}
      <div className="glass-panel p-5 sm:p-7 rounded-3xl border border-avenza-silver/15 shadow-3d-card relative">
        {/* Toggle Switcher */}
        {mode !== 'forgot_password' && (
          <div className="grid grid-cols-2 rounded-2xl bg-avenza-navy-950 p-1 border border-avenza-silver/10 mb-4">
            <button
              type="button"
              onClick={() => { setMode('login'); setErrorMsg(null); setSuccessMsg(null); }}
              className={`py-2 text-xs font-bold rounded-xl transition-all duration-200 ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-avenza-blue to-avenza-blue-glow text-white shadow-3d-btn'
                  : 'text-avenza-silver-dim hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setErrorMsg(null); setSuccessMsg(null); }}
              className={`py-2 text-xs font-bold rounded-xl transition-all duration-200 ${
                mode === 'register'
                  ? 'bg-gradient-to-r from-avenza-blue to-avenza-blue-glow text-white shadow-3d-btn'
                  : 'text-avenza-silver-dim hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {/* Google Sign In Button */}
        {mode !== 'forgot_password' && (
          <div className="mb-4">
            <button
              type="button"
              onClick={handleGoogleClick}
              disabled={googleLoading || loading}
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs flex items-center justify-center gap-2.5 shadow-md transition active:scale-[0.99]"
            >
              {googleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
              ) : (
                <>
                  <GoogleOfficialIcon />
                  <span>{mode === 'login' ? 'Continue with Google' : 'Sign up with Google'}</span>
                </>
              )}
            </button>

            <div className="relative flex py-3 items-center">
              <div className="flex-grow border-t border-avenza-silver/10" />
              <span className="flex-shrink mx-2 text-[9px] uppercase tracking-widest text-avenza-silver-dark font-semibold">
                Or with Credentials
              </span>
              <div className="flex-grow border-t border-avenza-silver/10" />
            </div>
          </div>
        )}

        {/* Feedback Alerts */}
        {errorMsg && (
          <div className="p-3 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
            <span className="leading-relaxed">{successMsg}</span>
          </div>
        )}

        {/* LOGIN FORM */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="block text-[10px] font-semibold text-avenza-silver-dim uppercase tracking-wider mb-1">
                Email or Phone Number
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-avenza-cyan absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  inputMode="email"
                  autoComplete="username"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="name@domain.com or 08012345678"
                  className="w-full bg-avenza-navy-950/90 border border-avenza-silver/15 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-white placeholder-avenza-silver-dark/60 focus:outline-none focus:border-avenza-cyan transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] font-semibold text-avenza-silver-dim uppercase tracking-wider">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => { setMode('forgot_password'); setErrorMsg(null); setSuccessMsg(null); }}
                  className="text-[10px] text-avenza-cyan hover:underline font-medium"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-avenza-cyan absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-avenza-navy-950/90 border border-avenza-silver/15 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-avenza-silver-dark/60 focus:outline-none focus:border-avenza-cyan transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-avenza-silver-dark hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-avenza-blue to-avenza-blue-glow hover:opacity-95 text-white text-xs font-bold tracking-wider uppercase transition shadow-3d-btn flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>Access My Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* REGISTRATION FORM */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-semibold text-avenza-silver-dim uppercase tracking-wider mb-1">
                  First Name
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-avenza-cyan absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={regData.firstName}
                    onChange={(e) => setRegData({ ...regData, firstName: e.target.value })}
                    placeholder="Ahmad"
                    className="w-full bg-avenza-navy-950/90 border border-avenza-silver/15 rounded-xl pl-8 pr-2.5 py-2 text-xs text-white placeholder-avenza-silver-dark/60 focus:outline-none focus:border-avenza-cyan transition"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-avenza-silver-dim uppercase tracking-wider mb-1">
                  Last Name
                </label>
                <input
                  type="text"
                  required
                  value={regData.lastName}
                  onChange={(e) => setRegData({ ...regData, lastName: e.target.value })}
                  placeholder="Muhammad"
                  className="w-full bg-avenza-navy-950/90 border border-avenza-silver/15 rounded-xl px-3 py-2 text-xs text-white placeholder-avenza-silver-dark/60 focus:outline-none focus:border-avenza-cyan transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-semibold text-avenza-silver-dim uppercase tracking-wider mb-1">
                  Phone (Nigeria)
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-avenza-cyan absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    inputMode="tel"
                    value={regData.phone}
                    onChange={(e) => setRegData({ ...regData, phone: e.target.value })}
                    placeholder="08012345678"
                    className="w-full bg-avenza-navy-950/90 border border-avenza-silver/15 rounded-xl pl-8 pr-2.5 py-2 text-xs text-white placeholder-avenza-silver-dark/60 focus:outline-none focus:border-avenza-cyan transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-avenza-silver-dim uppercase tracking-wider mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-avenza-cyan absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    inputMode="email"
                    value={regData.email}
                    onChange={(e) => setRegData({ ...regData, email: e.target.value })}
                    placeholder="you@domain.com"
                    className="w-full bg-avenza-navy-950/90 border border-avenza-silver/15 rounded-xl pl-8 pr-2.5 py-2 text-xs text-white placeholder-avenza-silver-dark/60 focus:outline-none focus:border-avenza-cyan transition"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-semibold text-avenza-silver-dim uppercase tracking-wider mb-1">
                  State
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-avenza-cyan absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <select
                    value={regData.stateOfResidence}
                    onChange={(e) => setRegData({ ...regData, stateOfResidence: e.target.value })}
                    className="w-full bg-avenza-navy-950/90 border border-avenza-silver/15 rounded-xl pl-7 pr-1.5 py-2 text-xs text-white focus:outline-none focus:border-avenza-cyan transition"
                  >
                    {NIGERIAN_STATES.map((s) => (
                      <option key={s.code} value={s.code} className="bg-avenza-navy-900">
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-avenza-silver-dim uppercase tracking-wider mb-1">
                  Account Tier
                </label>
                <div className="relative">
                  <Briefcase className="w-3.5 h-3.5 text-avenza-cyan absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <select
                    value={regData.accountType}
                    onChange={(e) => setRegData({ ...regData, accountType: e.target.value as 'personal' | 'agent' | 'enterprise' })}
                    className="w-full bg-avenza-navy-950/90 border border-avenza-silver/15 rounded-xl pl-7 pr-1.5 py-2 text-xs text-white focus:outline-none focus:border-avenza-cyan transition"
                  >
                    <option value="personal" className="bg-avenza-navy-900">Personal</option>
                    <option value="agent" className="bg-avenza-navy-900">VTU Agent</option>
                    <option value="enterprise" className="bg-avenza-navy-900">Enterprise</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 4-Digit Transaction PIN */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-semibold text-avenza-silver-dim uppercase tracking-wider mb-1">
                  4-Digit PIN
                </label>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 text-avenza-cyan absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    maxLength={4}
                    required
                    inputMode="numeric"
                    value={regData.transactionPin}
                    onChange={(e) => setRegData({ ...regData, transactionPin: e.target.value.replace(/\D/g, '') })}
                    placeholder="••••"
                    className="w-full bg-avenza-navy-950/90 border border-avenza-silver/15 rounded-xl pl-7 pr-2 py-2 text-xs text-white text-center tracking-widest font-mono focus:outline-none focus:border-avenza-cyan transition"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-avenza-silver-dim uppercase tracking-wider mb-1">
                  Confirm PIN
                </label>
                <input
                  type="password"
                  maxLength={4}
                  required
                  inputMode="numeric"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full bg-avenza-navy-950/90 border border-avenza-silver/15 rounded-xl px-2 py-2 text-xs text-white text-center tracking-widest font-mono focus:outline-none focus:border-avenza-cyan transition"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-[10px] font-semibold text-avenza-silver-dim uppercase tracking-wider mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-avenza-cyan absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full bg-avenza-navy-950/90 border border-avenza-silver/15 rounded-xl pl-8 pr-9 py-2 text-xs text-white placeholder-avenza-silver-dark/60 focus:outline-none focus:border-avenza-cyan transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-avenza-silver-dark hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>

              {regPassword.length > 0 && (
                <div className="mt-1.5 space-y-1">
                  <div className="flex items-center justify-between text-[9px]">
                    <span className="text-avenza-silver-dim">Strength:</span>
                    <span className={`font-semibold ${
                      passwordStrength.score <= 2 ? 'text-rose-400' :
                      passwordStrength.score <= 3 ? 'text-amber-400' : 'text-emerald-400'
                    }`}>
                      {passwordStrength.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 h-1">
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <div
                        key={lvl}
                        className={`rounded-full transition-all duration-300 ${
                          passwordStrength.score >= lvl
                            ? lvl <= 2 ? 'bg-rose-500' : lvl <= 3 ? 'bg-amber-400' : 'bg-emerald-400'
                            : 'bg-avenza-navy-800'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-avenza-blue to-avenza-blue-glow hover:opacity-95 text-white text-xs font-bold tracking-wider uppercase transition shadow-3d-btn flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Create Account</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* FORGOT PASSWORD FORM */}
        {mode === 'forgot_password' && (
          <form onSubmit={handlePasswordReset} className="space-y-3.5">
            <div>
              <label className="block text-[10px] font-semibold text-avenza-silver-dim uppercase tracking-wider mb-1">
                Registered Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-avenza-cyan absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  inputMode="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full bg-avenza-navy-950/90 border border-avenza-silver/15 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-avenza-cyan transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-avenza-blue hover:bg-avenza-blue-glow text-white text-xs font-bold tracking-wider uppercase transition shadow-3d-btn flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send Reset Link'}
            </button>

            <button
              type="button"
              onClick={() => { setMode('login'); setErrorMsg(null); setSuccessMsg(null); }}
              className="w-full text-center text-xs text-avenza-silver-dim hover:text-white pt-1"
            >
              Back to Sign In
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
export default CustomerAuth;
