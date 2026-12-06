import { supabase } from './supabase';
import type { NigerianState, AccountTier } from '../types/auth';

export interface AuthError {
  message: string;
  status?: number;
  code?: string;
}

export interface SignUpCustomerData {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  state: NigerianState;
  accountTier: AccountTier;
}

export interface AuthResponse {
  user: any;
  session: any;
}

function mapAuthErrorMessage(rawMessage: string): string {
  if (/invalid login credentials/i.test(rawMessage)) {
    return 'Invalid email/phone or password. Please verify and try again.';
  }
  if (/user already registered/i.test(rawMessage)) {
    return 'An account with this email address already exists. Please sign in instead.';
  }
  if (/password should be at least/i.test(rawMessage)) {
    return 'Password must be at least 8 characters in length.';
  }
  if (/rate limit/i.test(rawMessage)) {
    return 'Too many attempts. Please pause for a moment and try again.';
  }
  return rawMessage;
}

export async function signInWithCustomerCredentials(
  identifier: string,
  password: string
): Promise<AuthResponse> {
  const cleanId = identifier.trim();
  const emailToUse = cleanId.includes('@')
    ? cleanId.toLowerCase()
    : `${cleanId.replace(/\D/g, '')}@avenzsubng.com`;

  const { data, error } = await supabase.auth.signInWithPassword({
    email: emailToUse,
    password,
  });

  if (error) {
    throw {
      message: mapAuthErrorMessage(error.message),
      code: error.code || 'AUTH_ERROR',
    } as AuthError;
  }

  return {
    user: data.user,
    session: data.session,
  };
}

export async function signUpCustomer(
  data: SignUpCustomerData
): Promise<AuthResponse> {
  const { data: authData, error: signUpError } = await supabase.auth.signUp({
    email: data.email.toLowerCase().trim(),
    password: data.password,
    options: {
      data: {
        full_name: data.fullName.trim(),
        phone: data.phone,
        state: data.state,
        account_tier: data.accountTier,
      },
    },
  });

  if (signUpError) {
    throw {
      message: mapAuthErrorMessage(signUpError.message),
      code: signUpError.code || 'SIGNUP_ERROR',
    } as AuthError;
  }

  // Attempt to initialize profile in Supabase profiles table
  if (authData.user) {
    try {
      await supabase.from('profiles').upsert([
        {
          id: authData.user.id,
          email: data.email.toLowerCase().trim(),
          full_name: data.fullName.trim(),
          phone: data.phone,
          state: data.state,
          account_tier: data.accountTier,
          role: 'customer',
          is_verified: false,
          wallet_balance: 0.00,
        },
      ]);
    } catch {
      // Non-blocking sync
    }
  }

  return {
    user: authData.user,
    session: authData.session,
  };
}

export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.toLowerCase().trim(), {
    redirectTo: `${window.location.origin}/login`,
  });

  if (error) {
    throw {
      message: mapAuthErrorMessage(error.message),
      code: error.code || 'RESET_ERROR',
    } as AuthError;
  }
}

export async function signInWithGoogleOAuth(): Promise<void> {
  try { sessionStorage.setItem('avenza_fresh_login', '1'); } catch { /* optional */ }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/`,
    },
  });

  if (error) {
    throw {
      message: mapAuthErrorMessage(error.message),
      code: error.code || 'OAUTH_ERROR',
    } as AuthError;
  }
}
