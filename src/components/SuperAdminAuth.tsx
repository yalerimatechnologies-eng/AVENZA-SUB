import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Lock,
  Mail,
  KeyRound,
  Fingerprint,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  Server,
  RefreshCw,
  CheckCircle2
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  checkBiometricAvailability,
  authenticateWithBiometrics,
} from '../lib/biometrics';
import type { BiometricAvailability } from '../types/biometrics';

interface SuperAdminAuthProps {
  onAdminAuthenticated?: (adminSession: unknown) => void;
}

export const SuperAdminAuth: React.FC<SuperAdminAuthProps> = ({ onAdminAuthenticated }) => {
  const [step, setStep] = useState<'credentials' | 'totp_challenge' | 'bio_quick'>('credentials');
  const [email, setEmail] = useState<string>('super@avenzsubng.com');
  const [password, setPassword] = useState<string>('');
  const [totpCode, setTotpCode] = useState<string>('');
  const [factorId, setFactorId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [bioLoading, setBioLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [bioState, setBioState] = useState<BiometricAvailability>({
    isSupported: false,
    hasPlatformAuthenticator: false,
    isEnrolled: false,
    storedProfile: null,
    sensorLabel: 'Admin Biometric Sensor',
  });

  useEffect(() => {
    checkBiometrics();
  }, []);

  const checkBiometrics = async () => {
    const status = await checkBiometricAvailability();
    setBioState(status);
    if (status.isEnrolled && status.storedProfile?.email === 'super@avenzsubng.com') {
      setStep('bio_quick');
    }
  };

  const handleBiometricAdminSignIn = async () => {
    setErrorMessage(null);
    setBioLoading(true);

    try {
      const result = await authenticateWithBiometrics();
      if (result.success && result.profile) {
        const { data: { session } } = await supabase.auth.getSession();
        const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        const needsMfa = aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2';
        if (session?.user.email !== 'super@avenzsubng.com' || needsMfa) {
          setStep('credentials');
          setErrorMessage('Session expired. Please sign in with your password.');
          return;
        }
        setSuccessMessage('Biometric signature verified. Authorizing Super Admin session...');
        setTimeout(() => {
          if (onAdminAuthenticated) {
            onAdminAuthenticated({
              role: 'super_admin',
              email: result.profile?.email,
              authenticatedVia: 'hardware_biometrics',
            });
          }
        }, 1000);
      } else {
        setErrorMessage(result.error || 'Biometric authentication failed.');
      }
    } catch (err: unknown) {
      const error = err as Error;
      setErrorMessage(error.message || 'Biometric error occurred.');
    } finally {
      setBioLoading(false);
    }
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data.user?.email !== 'super@avenzsubng.com') {
        await supabase.auth.signOut();
        throw new Error('Access denied. This account is not a Super Administrator.');
      }

      // Check MFA Factors
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) throw factorsError;

      const verifiedTotp = factors?.totp?.find((f) => f.status === 'verified');

      if (verifiedTotp) {
        setFactorId(verifiedTotp.id);
        setStep('totp_challenge');
        setSuccessMessage('Primary credentials accepted. Enter TOTP code.');
      } else {
        setSuccessMessage('Super Administrator authenticated.');
        if (onAdminAuthenticated) {
          onAdminAuthenticated(data.user);
        }
      }
    } catch (err: unknown) {
      const error = err as Error;
      setErrorMessage(error.message || 'Access denied. Invalid credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTotpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!factorId || !totpCode) return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
      if (challengeError) throw challengeError;

      const { data, error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: totpCode.trim(),
      });

      if (verifyError) throw verifyError;

      setSuccessMessage('Two-Factor Authentication verified. Access granted.');
      if (onAdminAuthenticated) {
        onAdminAuthenticated(data.user);
      }
    } catch (err: unknown) {
      const error = err as Error;
      setErrorMessage(error.message || 'Invalid TOTP code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative w-full max-w-md mx-auto">
      <div className="absolute -top-16 -left-16 w-56 h-56 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -right-16 w-56 h-56 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative bg-slate-900/95 backdrop-blur-2xl border border-sky-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-sky-950/50">
        
        {/* Security Shield Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative group mb-3">
            <div className="absolute -inset-1 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-2xl blur-md opacity-50" />
            <div className="relative w-16 h-16 rounded-2xl bg-slate-950 border border-sky-500/50 p-3 flex items-center justify-center text-sky-400">
              <ShieldAlert className="w-8 h-8" />
            </div>
          </div>
          <span className="text-[10px] font-bold tracking-widest text-sky-400 bg-sky-950/80 border border-sky-800/80 px-3 py-1 rounded-full uppercase mb-1">
            Restricted Operational Gateway
          </span>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
            Super Administrator
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Zero-Trust Access Control & Biometric Enforcement
          </p>
        </div>

        {/* Feedback Messages */}
        {errorMessage && (
          <div className="mb-5 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <p className="text-xs text-rose-200">{errorMessage}</p>
          </div>
        )}

        {successMessage && (
          <div className="mb-5 p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-xs text-emerald-200">{successMessage}</p>
          </div>
        )}

        {/* ------------------------------------------------------ */}
        {/* STEP: BIOMETRIC QUICK LOGIN                            */}
        {/* ------------------------------------------------------ */}
        {step === 'bio_quick' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-slate-950 border border-sky-500/20 text-center">
              <Fingerprint className="w-12 h-12 text-sky-400 mx-auto mb-2 animate-pulse" />
              <h3 className="text-sm font-bold text-slate-200">Admin Passkey Ready</h3>
              <p className="text-xs text-slate-400 mt-1">
                Touch your registered fingerprint sensor to authorize access.
              </p>
            </div>

            <button
              type="button"
              onClick={handleBiometricAdminSignIn}
              disabled={bioLoading}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/25 transition-all active:scale-[0.98]"
            >
              {bioLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Scanning Admin Sensor...</span>
                </>
              ) : (
                <>
                  <Fingerprint className="w-5 h-5" />
                  <span>Verify Biometric Credentials</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setStep('credentials')}
              className="w-full text-center text-xs text-slate-400 hover:text-slate-200 py-1"
            >
              Use Primary Password Instead
            </button>
          </div>
        )}

        {/* ------------------------------------------------------ */}
        {/* STEP: PRIMARY CREDENTIALS                              */}
        {/* ------------------------------------------------------ */}
        {step === 'credentials' && (
          <form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Administrator Email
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
                  className="w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-100 focus:outline-none focus:border-sky-500 transition-all font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Master Security Key / Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••••••"
                  className="w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-100 focus:outline-none focus:border-sky-500 transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/25 transition-all active:scale-[0.98] disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying Master Credentials...</span>
                </>
              ) : (
                <>
                  <span>Authenticate Gateway</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {bioState.isEnrolled && (
              <button
                type="button"
                onClick={() => setStep('bio_quick')}
                className="w-full text-center text-xs text-sky-400 hover:text-sky-300 flex items-center justify-center gap-1.5 pt-1"
              >
                <Fingerprint className="w-3.5 h-3.5" />
                <span>Switch to Biometric Scan</span>
              </button>
            )}
          </form>
        )}

        {/* ------------------------------------------------------ */}
        {/* STEP: TOTP MFA CHALLENGE                               */}
        {/* ------------------------------------------------------ */}
        {step === 'totp_challenge' && (
          <form onSubmit={handleTotpVerify} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                6-Digit Authenticator Code
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000 000"
                  className="w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-center text-lg tracking-widest font-mono text-white focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/25 transition-all"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Validating TOTP...</span>
                </>
              ) : (
                <>
                  <span>Verify TOTP & Unlock</span>
                  <ShieldCheck className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* Footer Security Notice */}
        <div className="mt-6 pt-4 border-t border-slate-800 text-center text-[10px] text-slate-500 flex items-center justify-center gap-1.5">
          <Server className="w-3 h-3 text-sky-400" />
          <span>AVENZA Super Admin Node: 2f52b9c4</span>
        </div>
      </div>
    </div>
  );
};

export default SuperAdminAuth;
