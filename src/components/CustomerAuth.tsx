import React, { useState, useEffect } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Phone,
  MapPin,
  KeyRound,
  Fingerprint,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Zap,
  Trash2,
  X
} from 'lucide-react';
import {
  NIGERIAN_STATES,
  validateNigerianPhone,
  evaluatePasswordStrength,
  type NigerianState,
  type AccountTier,
} from '../types/auth';
import type { BiometricAvailability } from '../types/biometrics';
import {
  checkBiometricAvailability,
  authenticateWithBiometrics,
  enrollBiometricCredential,
  revokeBiometricCredential
} from '../lib/biometrics';
import {
  signInWithCustomerCredentials,
  signUpCustomer,
  requestPasswordReset,
  signInWithGoogleOAuth,
  type AuthError,
} from '../lib/auth-service';

export type AuthScreenMode = 'signin' | 'register' | 'forgot' | 'login' | 'forgot_password';

interface CustomerAuthProps {
  initialMode?: AuthScreenMode;
  onAuthSuccess?: (user: unknown) => void;
}

export const CustomerAuth: React.FC<CustomerAuthProps> = ({
  initialMode = 'signin',
  onAuthSuccess,
}) => {
  const normalizeMode = (m: AuthScreenMode): 'signin' | 'register' | 'forgot' => {
    if (m === 'login') return 'signin';
    if (m === 'forgot_password') return 'forgot';
    return m as 'signin' | 'register' | 'forgot';
  };

  const [mode, setMode] = useState<'signin' | 'register' | 'forgot'>(normalizeMode(initialMode));
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [googleLoading, setGoogleLoading] = useState<boolean>(false);
  const [bioLoading, setBioLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Biometrics State
  const [bioState, setBioState] = useState<BiometricAvailability>({
    isSupported: false,
    hasPlatformAuthenticator: false,
    isEnrolled: false,
    storedProfile: null,
    sensorLabel: 'Biometric Sensor',
  });
  const [showBioModal, setShowBioModal] = useState<boolean>(false);
  const [bioEnrollSuccess, setBioEnrollSuccess] = useState<boolean>(false);

  // Form State
  const [fullName, setFullName] = useState<string>('');
  const [identifier, setIdentifier] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [transactionPin, setTransactionPin] = useState<string>('');
  const [selectedState, setSelectedState] = useState<NigerianState>('Lagos');
  const [accountTier, setAccountTier] = useState<AccountTier>('starter');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);

  useEffect(() => {
    refreshBiometricStatus();
  }, []);

  const refreshBiometricStatus = async () => {
    const status = await checkBiometricAvailability();
    setBioState(status);
  };

  const passwordStrength = evaluatePasswordStrength(password);

  const resetMessages = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleModeChange = (newMode: 'signin' | 'register' | 'forgot') => {
    resetMessages();
    setMode(newMode);
  };

  const handleBiometricLogin = async () => {
    resetMessages();
    setBioLoading(true);

    try {
      const result = await authenticateWithBiometrics();
      if (result.success && result.profile) {
        setSuccessMessage(`Biometric verified! Signing in as ${result.profile.fullName || result.profile.email}...`);
        setIdentifier(result.profile.email);

        setTimeout(() => {
          if (onAuthSuccess) {
            onAuthSuccess({
              id: result.profile?.userId,
              email: result.profile?.email,
              fullName: result.profile?.fullName,
              biometricAuthenticated: true,
            });
          }
        }, 1200);
      } else {
        setErrorMessage(result.error || 'Biometric verification failed.');
      }
    } catch (err: unknown) {
      const error = err as Error;
      setErrorMessage(error.message || 'An error occurred during fingerprint verification.');
    } finally {
      setBioLoading(false);
      await refreshBiometricStatus();
    }
  };

  const handleEnrollBiometrics = async () => {
    resetMessages();
    setBioLoading(true);

    try {
      const targetEmail = email || identifier;
      if (!targetEmail) {
        setErrorMessage('Please enter your email address to link with your fingerprint.');
        setBioLoading(false);
        return;
      }

      const result = await enrollBiometricCredential({
        id: `user_${Date.now()}`,
        email: targetEmail.trim().toLowerCase(),
        fullName: fullName.trim() || 'AVENZA Customer',
      });

      if (result.success) {
        setBioEnrollSuccess(true);
        setSuccessMessage('Smart Fingerprint successfully linked to this device!');
        await refreshBiometricStatus();
        setTimeout(() => {
          setShowBioModal(false);
          setBioEnrollSuccess(false);
        }, 1800);
      } else {
        setErrorMessage(result.error || 'Could not register biometric key.');
      }
    } catch (err: unknown) {
      const error = err as Error;
      setErrorMessage(error.message || 'Failed to register biometric passkey.');
    } finally {
      setBioLoading(false);
    }
  };

  const handleRemoveBiometric = async () => {
    await revokeBiometricCredential();
    refreshBiometricStatus();
    setSuccessMessage('Biometric fingerprint credentials removed from this device.');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!identifier.trim()) {
      setErrorMessage('Please enter your email or Nigerian phone number.');
      return;
    }

    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setIsLoading(true);

    try {
      const { user } = await signInWithCustomerCredentials(identifier.trim(), password);
      setSuccessMessage('Welcome back! Loading your dashboard...');

      if (onAuthSuccess) {
        onAuthSuccess(user);
      }
    } catch (err: unknown) {
      const error = err as AuthError;
      setErrorMessage(error.message || 'Failed to sign in. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!fullName.trim() || fullName.trim().length < 3) {
      setErrorMessage('Please enter your full legal name (minimum 3 characters).');
      return;
    }

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMessage('Please provide a valid email address.');
      return;
    }

    const phoneValidation = validateNigerianPhone(phone);
    if (!phoneValidation.isValid) {
      setErrorMessage(phoneValidation.message || 'Invalid Nigerian phone number.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-check.');
      return;
    }

    if (!/^\d{4}$/.test(transactionPin)) {
      setErrorMessage('Please set a secure 4-digit transaction PIN (digits only).');
      return;
    }

    setIsLoading(true);

    try {
      const { user } = await signUpCustomer({
        email: email.trim().toLowerCase(),
        password,
        fullName: fullName.trim(),
        phone: phoneValidation.formatted,
        state: selectedState,
        accountTier,
        transactionPin,
      });

      setSuccessMessage('Account created successfully! Welcome to AVENZA.');

      if (bioState.hasPlatformAuthenticator && !bioState.isEnrolled) {
        setTimeout(() => {
          setShowBioModal(true);
        }, 1500);
      }

      if (onAuthSuccess) {
        onAuthSuccess(user);
      }
    } catch (err: unknown) {
      const error = err as AuthError;
      setErrorMessage(error.message || 'Unable to complete registration. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMessage('Please enter a valid registered email address.');
      return;
    }

    setIsLoading(true);

    try {
      await requestPasswordReset(email.trim().toLowerCase());
      setSuccessMessage('A secure password reset link has been dispatched to your email address.');
    } catch (err: unknown) {
      const error = err as AuthError;
      setErrorMessage(error.message || 'Failed to dispatch reset instructions.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    resetMessages();
    setGoogleLoading(true);

    try {
      await signInWithGoogleOAuth();
    } catch (err: unknown) {
      const error = err as AuthError;
      setErrorMessage(error.message || 'Google authentication could not be initiated.');
      setGoogleLoading(false);
    }
  };

  return (
    <div className="relative w-full max-w-md mx-auto">
      <div className="absolute -top-16 -left-16 w-56 h-56 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -right-16 w-56 h-56 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative bg-slate-900/90 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-black/60 transition-all duration-300">
        
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative group mb-3">
            <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500 to-teal-400 rounded-2xl blur-md opacity-40 group-hover:opacity-75 transition duration-500" />
            <div className="relative w-16 h-16 rounded-2xl bg-slate-950 border border-slate-800 p-2 flex items-center justify-center shadow-inner">
              <img
                src="/avenza.png"
                alt="AVENZA Logo"
                className="w-full h-full object-contain filter drop-shadow"
              />
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
            AVENZA
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
            Nigeria's Premier Digital Services & Bill Payment Hub
          </p>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="grid grid-cols-2 p-1 bg-slate-950/80 border border-slate-800/90 rounded-2xl mb-6">
          <button
            type="button"
            onClick={() => handleModeChange('signin')}
            className={`py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all duration-200 flex items-center justify-center gap-1.5 ${
              mode === 'signin'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-md font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('register')}
            className={`py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all duration-200 flex items-center justify-center gap-1.5 ${
              mode === 'register'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-md font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Create Account</span>
          </button>
        </div>

        {/* Feedback Alerts */}
        {errorMessage && (
          <div className="mb-5 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-start gap-3 animate-fadeIn">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-rose-200 leading-snug">{errorMessage}</p>
          </div>
        )}

        {successMessage && (
          <div className="mb-5 p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-start gap-3 animate-fadeIn">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-emerald-200 leading-snug">{successMessage}</p>
          </div>
        )}

        {/* Biometric Sign In Card */}
        {mode === 'signin' && bioState.isEnrolled && bioState.storedProfile && (
          <div className="mb-6 p-4 rounded-2xl bg-gradient-to-br from-emerald-950/40 via-slate-950 to-slate-900 border border-emerald-500/30 shadow-lg relative overflow-hidden group">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Fingerprint className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-200 tracking-wide uppercase">
                    Smart Biometric Login
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Linked: <span className="text-emerald-300 font-medium">{bioState.storedProfile.email}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRemoveBiometric}
                title="Remove fingerprint binding"
                className="text-slate-500 hover:text-rose-400 p-1.5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleBiometricLogin}
              disabled={bioLoading || isLoading}
              className="w-full py-3 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all duration-200 active:scale-[0.98]"
            >
              {bioLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Scanning Sensor...</span>
                </>
              ) : (
                <>
                  <Fingerprint className="w-5 h-5 animate-pulse" />
                  <span>Touch Fingerprint to Sign In</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Sign In Form */}
        {mode === 'signin' && (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Email Address or Phone Number
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@email.com or 08012345678"
                  className="w-full pl-10 pr-4 py-3 bg-slate-950/70 border border-slate-800 rounded-xl text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => handleModeChange('forgot')}
                  className="text-xs text-emerald-400 hover:text-emerald-300 transition-colors font-medium"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your account password"
                  className="w-full pl-10 pr-11 py-3 bg-slate-950/70 border border-slate-800 rounded-xl text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded bg-slate-950 border-slate-800 text-emerald-500 focus:ring-emerald-500"
                />
                <span>Remember this device</span>
              </label>

              {bioState.hasPlatformAuthenticator && !bioState.isEnrolled && (
                <button
                  type="button"
                  onClick={() => setShowBioModal(true)}
                  className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-medium"
                >
                  <Fingerprint className="w-3.5 h-3.5" />
                  <span>Setup Biometrics</span>
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading || googleLoading}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all duration-200 active:scale-[0.98] disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* Register Form */}
        {mode === 'register' && (
          <form onSubmit={handleSignUp} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Full Legal Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Ibrahim Babatunde Okafor"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950/70 border border-slate-800 rounded-xl text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@email.com"
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-950/70 border border-slate-800 rounded-xl text-xs sm:text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nigerian Phone
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Phone className="w-4 h-4" />
                  </div>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="080 1234 5678"
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-950/70 border border-slate-800 rounded-xl text-xs sm:text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-all"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  State of Residence
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <select
                    value={selectedState}
                    onChange={(e) => setSelectedState(e.target.value as NigerianState)}
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-950/70 border border-slate-800 rounded-xl text-xs sm:text-sm text-slate-100 focus:outline-none focus:border-emerald-500 transition-all appearance-none cursor-pointer"
                  >
                    {NIGERIAN_STATES.map((s) => (
                      <option key={s.value} value={s.value} className="bg-slate-900 text-slate-200">
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Account Tier
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Zap className="w-4 h-4" />
                  </div>
                  <select
                    value={accountTier}
                    onChange={(e) => setAccountTier(e.target.value as AccountTier)}
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-950/70 border border-slate-800 rounded-xl text-xs sm:text-sm text-slate-100 focus:outline-none focus:border-emerald-500 transition-all appearance-none cursor-pointer"
                  >
                    <option value="starter" className="bg-slate-900 text-slate-200">Standard Customer</option>
                    <option value="reseller" className="bg-slate-900 text-slate-200">VTU Reseller / Agent</option>
                    <option value="api_partner" className="bg-slate-900 text-slate-200">API Partner</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Password (8+ chars)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create password"
                    className="w-full pl-10 pr-9 py-2.5 bg-slate-950/70 border border-slate-800 rounded-xl text-xs sm:text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full pl-10 pr-9 py-2.5 bg-slate-950/70 border border-slate-800 rounded-xl text-xs sm:text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300"
                  >
                    {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {password && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Password Strength:</span>
                  <span className={`font-semibold ${
                    passwordStrength.score >= 4 ? 'text-emerald-400' :
                    passwordStrength.score >= 3 ? 'text-amber-400' : 'text-rose-400'
                  }`}>
                    {passwordStrength.label}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 h-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`rounded-full transition-all duration-300 ${
                        passwordStrength.score >= step
                          ? step >= 4 ? 'bg-emerald-400' : step >= 3 ? 'bg-amber-400' : 'bg-rose-400'
                          : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                4-Digit Transaction Security PIN
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={transactionPin}
                  onChange={(e) => setTransactionPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Set 4-digit PIN for airtime & bill authorizations"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950/70 border border-slate-800 rounded-xl text-sm text-slate-100 placeholder-slate-600 tracking-widest focus:outline-none focus:border-emerald-500 transition-all font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || googleLoading}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all duration-200 active:scale-[0.98] disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <span>Complete Registration</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* Forgot Password Form */}
        {mode === 'forgot' && (
          <form onSubmit={handlePasswordReset} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Registered Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@email.com"
                  className="w-full pl-10 pr-4 py-3 bg-slate-950/70 border border-slate-800 rounded-xl text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all duration-200 active:scale-[0.98] disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Sending Instructions...</span>
                </>
              ) : (
                <>
                  <span>Send Recovery Link</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleModeChange('signin')}
              className="w-full text-center text-xs text-slate-400 hover:text-slate-200 transition-colors py-1"
            >
              Return to Sign In
            </button>
          </form>
        )}

        {/* Google Sign In */}
        {mode !== 'forgot' && (
          <div className="mt-6 pt-5 border-t border-slate-800/80">
            <div className="relative flex justify-center text-xs uppercase mb-4">
              <span className="bg-slate-900 px-3 text-slate-500 font-semibold tracking-wider">
                Or Continue With
              </span>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading || isLoading}
              className="w-full py-3 px-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-slate-700 text-slate-200 font-medium rounded-xl text-sm flex items-center justify-center gap-3 shadow-md transition-all duration-200 active:scale-[0.98] disabled:opacity-50"
            >
              {googleLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
                  <span>Connecting to Google...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>
          </div>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-slate-500 font-medium">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>256-Bit Encrypted & Central Bank of Nigeria Compliant</span>
        </div>
      </div>

      {/* Biometric Setup Modal */}
      {showBioModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-center">
            <button
              type="button"
              onClick={() => setShowBioModal(false)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-300 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Fingerprint className="w-8 h-8 animate-pulse" />
            </div>

            <h3 className="text-lg font-bold text-slate-100 mb-1">
              Enable Smart Fingerprint
            </h3>
            <p className="text-xs text-slate-400 mb-5 leading-relaxed">
              Unlock your AVENZA account instantly using your Android fingerprint sensor without typing your password.
            </p>

            {bioEnrollSuccess ? (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs font-semibold flex items-center justify-center gap-2 mb-4">
                <CheckCircle2 className="w-4 h-4" />
                <span>Sensor successfully enrolled!</span>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleEnrollBiometrics}
                  disabled={bioLoading}
                  className="w-full py-3 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all active:scale-[0.98]"
                >
                  {bioLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                      <span>Touch Fingerprint Sensor...</span>
                    </>
                  ) : (
                    <>
                      <Fingerprint className="w-4 h-4" />
                      <span>Scan Fingerprint Now</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowBioModal(false)}
                  className="w-full py-2.5 text-xs text-slate-400 hover:text-slate-200 transition-colors"
                >
                  Maybe Later
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerAuth;
