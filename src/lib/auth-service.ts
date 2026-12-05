import { supabase, isAuthorizedSuperAdmin, SUPER_ADMIN_EMAIL } from './supabase';
import type { CustomerRegistrationPayload } from '../types/auth';

export interface AuthResult<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errorCode?: string;
}

export const AuthService = {
  // Map raw backend errors to friendly customer notices
  sanitizeError(error: unknown): string {
    const raw = (error as Error)?.message || '';
    if (!raw) return 'Unable to complete request. Please verify your connection.';
    if (raw.includes('Invalid login credentials')) return 'Incorrect email, phone number, or password.';
    if (raw.includes('User already registered')) return 'An account with this email or phone already exists.';
    if (raw.includes('Password should be at least')) return 'Password must be at least 8 characters long.';
    if (raw.includes('rate limit')) return 'Too many attempts. Please wait a moment and try again.';
    if (raw.includes('network') || raw.includes('Failed to fetch')) return 'Network connection interrupted. Please try again.';
    return 'Authentication could not be completed. Please check your details.';
  },

  // Customer Sign In (Email or Nigerian Phone)
  async signInWithIdentifier(identifier: string, password: string): Promise<AuthResult> {
    try {
      const cleanId = identifier.trim();
      const isEmail = cleanId.includes('@');

      let response;
      if (isEmail) {
        response = await supabase.auth.signInWithPassword({
          email: cleanId.toLowerCase(),
          password,
        });
      } else {
        const phoneFormatted = cleanId.startsWith('+234')
          ? cleanId
          : cleanId.startsWith('0')
          ? `+234${cleanId.slice(1)}`
          : `+234${cleanId}`;

        response = await supabase.auth.signInWithPassword({
          phone: phoneFormatted,
          password,
        });
      }

      if (response.error) throw response.error;
      return { success: true, data: response.data.user };
    } catch (err) {
      return { success: false, message: this.sanitizeError(err) };
    }
  },

  // Customer Registration
  async registerCustomer(payload: CustomerRegistrationPayload, password: string): Promise<AuthResult> {
    try {
      const metadata = {
        first_name: payload.firstName.trim(),
        last_name: payload.lastName.trim(),
        phone: payload.phone,
        state: payload.stateOfResidence,
        account_type: payload.accountType,
        transaction_pin: payload.transactionPin,
        referral_code: payload.referralCode || null,
        role: 'customer',
      };

      const { data, error } = await supabase.auth.signUp({
        email: payload.email.trim().toLowerCase(),
        password,
        options: { data: metadata },
      });

      if (error) throw error;
      return {
        success: true,
        data: { user: data.user, session: data.session },
        message: data.session ? 'Account ready!' : 'Please check your email to verify your registration.',
      };
    } catch (err) {
      return { success: false, message: this.sanitizeError(err) };
    }
  },

  // Google OAuth Initiation
  async signInWithGoogle(): Promise<AuthResult> {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/`,
        },
      });
      if (error) throw error;
      return { success: true };
    } catch (err) {
      return { success: false, message: 'Google sign-in is temporarily unavailable. Please use email or phone.' };
    }
  },

  // Password Recovery
  async sendPasswordRecovery(email: string): Promise<AuthResult> {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/forgot-password`,
      });
      if (error) throw error;
      return { success: true, message: 'Password recovery link has been dispatched to your email.' };
    } catch (err) {
      return { success: false, message: this.sanitizeError(err) };
    }
  },

  // Super Admin Primary Authentication
  async authenticateSuperAdmin(password: string): Promise<AuthResult> {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: SUPER_ADMIN_EMAIL,
        password,
      });

      if (error) throw error;
      if (!data.user || !isAuthorizedSuperAdmin(data.user)) {
        await supabase.auth.signOut();
        return { success: false, message: 'Access Denied: Restricted to authorized Super Administrator.' };
      }

      return { success: true, data: data.user };
    } catch (err) {
      return { success: false, message: 'Administrator credentials could not be verified.' };
    }
  },

  // Sign Out
  async signOut(): Promise<void> {
    try {
      await supabase.auth.signOut();
    } catch {
      // Clean local storage if network fails
      localStorage.removeItem('avenza_auth_session');
    }
  },
};
