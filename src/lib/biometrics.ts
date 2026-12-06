import { supabase, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './supabase';

// Passkeys are created and verified by Supabase Auth on the server.
// This local flag only decides which shortcut to show. It never proves identity.
const HINT = 'avenza_passkey_hint';

export type SensorState = 'idle' | 'active' | 'success' | 'error';

export const passkeySupported = () =>
  typeof window !== 'undefined' && window.isSecureContext && typeof window.PublicKeyCredential === 'function';

export function getPasskeyHint(): string | null {
  try { return localStorage.getItem(HINT); } catch { return null; }
}
export function setPasskeyHint(id: string | null) {
  try {
    if (id) localStorage.setItem(HINT, id);
    else localStorage.removeItem(HINT);
    localStorage.removeItem('avenza_bio_enrolled_user'); // old, unverified record
  } catch { /* storage unavailable */ }
}

export function describePasskeyError(err: unknown): string {
  const e = (err ?? {}) as { name?: string; code?: string; message?: string };
  const text = `${e.name} ${e.code} ${e.message}`;
  if (/NotAllowed|abort|cancel/i.test(text)) return 'Cancelled or timed out. You can try again or use your password.';
  if (/passkey_disabled/.test(text)) return 'Fingerprint login is not switched on for AVENZA yet. Use your password.';
  if (/webauthn_credential_not_found/.test(text)) return 'This fingerprint login was removed or is no longer valid. Sign in with your password.';
  if (/webauthn_credential_exists/.test(text)) return 'This device already has a passkey for your account.';
  if (/too_many_passkeys/.test(text)) return 'Passkey limit reached. Remove an old one first.';
  if (/SecurityError|rp.?id|origin/i.test(text)) return `This address (${window.location.origin}) is not allowed. Add it under Supabase passkey settings.`;
  return `Fingerprint request failed: ${e.message || e.code || 'unknown error'}`;
}

/** Asks Supabase whether passkeys are switched on, and tells the user what to fix. */
export async function checkPasskeyReady(): Promise<string> {
  const host = window.location.hostname;
  if (!window.isSecureContext) return 'Open AVENZA with https:// (or localhost). Fingerprint login needs a secure address.';
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/passkeys/authentication/options`, {
      method: 'POST', headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' }, body: '{}',
    });
    const text = await r.text().catch(() => '');
    if (r.status === 404 || /passkey_disabled/.test(text)) return `Passkeys are switched off in Supabase. Turn on Authentication > Passkeys and set the RP ID to ${host}.`;
    if (r.ok) return `Supabase passkeys are on. Its RP ID must be exactly ${host} and the allowed origin https://${host}. Fingerprints made on another address (for example localhost) do not work here: sign in with your password and register again.`;
  } catch { /* offline or blocked: fall through */ }
  return `Check your connection. Supabase passkey RP ID must be ${host}.`;
}

/** Plain-language reason plus the most likely fix. */
export async function explainPasskeyFailure(err: unknown): Promise<string> {
  const base = describePasskeyError(err);
  const e = (err ?? {}) as { name?: string; code?: string; message?: string };
  if (/NotAllowed|abort|cancel/i.test(`${e.name} ${e.code} ${e.message}`)) return base;
  return `${base} ${await checkPasskeyReady()}`;
}

export async function signInWithPasskey() {
  const { data, error } = await supabase.auth.signInWithPasskey();
  if (error) {
    if ((error as { code?: string }).code === 'webauthn_credential_not_found') setPasskeyHint(null);
    throw error;
  }
  if (!data.user) throw new Error('Passkey sign-in did not return an account.');
  return data.user;
}

export async function registerPasskey() {
  const { data, error } = await supabase.auth.registerPasskey();
  if (error) throw error;
  if (data?.id) setPasskeyHint(data.id);
}

export async function listPasskeys() {
  const { data, error } = await supabase.auth.passkey.list();
  if (error) throw error;
  return data ?? [];
}

export async function deletePasskey(passkeyId: string) {
  const { error } = await supabase.auth.passkey.delete({ passkeyId });
  if (error) throw error;
  if (getPasskeyHint() === passkeyId) setPasskeyHint(null);
}
