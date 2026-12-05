import { supabase } from './supabase';
import type { BiometricProfile, BiometricAvailability, BiometricAuthResult } from '../types/biometrics';

const BIO_LOCAL_HINT = 'avenza_bio_enrolled_user';

// Helper: Convert ArrayBuffer to Base64URL
export function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

// Helper: Convert Base64URL to Uint8Array with explicit ArrayBuffer
export function base64UrlToBuffer(base64Url: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return buffer;
}

// Helper: Detect Device & Hardware Sensor Label
export function getDeviceSensorLabel(): string {
  if (typeof navigator === 'undefined') return 'Hardware Sensor';
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'Android Fingerprint / Biometric Sensor';
  if (/iPhone|iPad/i.test(ua)) return 'Apple Biometrics (Face ID / Touch ID)';
  if (/Macintosh/i.test(ua)) return 'Mac Touch ID';
  if (/Windows/i.test(ua)) return 'Windows Hello Fingerprint';
  return 'Smart Platform Authenticator';
}

/**
 * Check if the current browser and operating system support Platform Biometrics
 */
export async function checkBiometricAvailability(): Promise<BiometricAvailability> {
  const isSupported =
    typeof window !== 'undefined' &&
    window.PublicKeyCredential !== undefined &&
    typeof window.PublicKeyCredential === 'function';

  let hasPlatformAuthenticator = false;

  if (isSupported && typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
    try {
      hasPlatformAuthenticator = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      hasPlatformAuthenticator = false;
    }
  }

  let storedProfile: BiometricProfile | null = null;
  const localHint = typeof localStorage !== 'undefined' ? localStorage.getItem(BIO_LOCAL_HINT) : null;
  if (localHint) {
    try {
      storedProfile = JSON.parse(localHint);
    } catch {
      storedProfile = null;
    }
  }

  return {
    isSupported,
    hasPlatformAuthenticator,
    isEnrolled: Boolean(storedProfile && storedProfile.credentialId),
    storedProfile,
    sensorLabel: getDeviceSensorLabel(),
  };
}

/**
 * Create a secure ephemeral challenge nonce
 */
export async function generateServerChallenge(
  userId: string | null,
  purpose: 'enrollment' | 'authentication' | 'admin_stepup'
): Promise<string> {
  const randomBytes = new Uint8Array(32);
  window.crypto.getRandomValues(randomBytes);
  const challengeStr = bufferToBase64Url(randomBytes.buffer as ArrayBuffer);

  try {
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    await supabase.from('biometric_challenges').insert([
      {
        user_id: userId,
        challenge: challengeStr,
        purpose,
        expires_at: expiresAt,
        used: false,
      },
    ]);
  } catch {
    // Ephemeral challenge fallback
  }

  return challengeStr;
}

/**
 * Enroll a hardware biometric credential for an authenticated user (Customer or Super Admin)
 */
export async function enrollBiometricCredential(
  user: { id: string; email: string; fullName: string; role?: 'customer' | 'super_admin' }
): Promise<BiometricAuthResult> {
  try {
    const availability = await checkBiometricAvailability();
    if (!availability.isSupported) {
      return { success: false, error: 'WebAuthn biometric standard is not supported on this browser.' };
    }

    if (!availability.hasPlatformAuthenticator) {
      return {
        success: false,
        error: 'No hardware fingerprint sensor or platform authenticator detected on this device.',
      };
    }

    const challengeBase64 = await generateServerChallenge(user.id, 'enrollment');
    const challengeBuffer = base64UrlToBuffer(challengeBase64);

    const encoder = new TextEncoder();
    const userIdBuffer = new Uint8Array(encoder.encode(user.id));

    const host = window.location.hostname;
    const rpId = host === 'localhost' || host === '127.0.0.1' ? host : host.split(':')[0];

    const createOptions: PublicKeyCredentialCreationOptions = {
      challenge: challengeBuffer,
      rp: {
        name: 'AVENZA Digital Services',
        id: rpId,
      },
      user: {
        id: userIdBuffer,
        name: user.email,
        displayName: user.fullName || user.email,
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },   // ES256
        { alg: -257, type: 'public-key' }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
      attestation: 'none',
    };

    const credential = (await navigator.credentials.create({
      publicKey: createOptions,
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { success: false, error: 'Biometric enrollment was not completed. Sensor timed out.' };
    }

    const credentialId = bufferToBase64Url(credential.rawId);
    const rawResponse = credential.response as any;
    const publicKey = typeof rawResponse.getPublicKeyAlgorithm === 'function'
      ? `alg:${rawResponse.getPublicKeyAlgorithm()}`
      : 'standard-public-key';

    // Store in Supabase credentials table
    try {
      await supabase.from('biometric_credentials').insert([
        {
          user_id: user.id,
          credential_id: credentialId,
          public_key: publicKey,
          device_label: getDeviceSensorLabel(),
          transports: ['internal'],
          is_revoked: false,
        },
      ]);

      await supabase
        .from('profiles')
        .update({ biometrics_enabled: true, updated_at: new Date().toISOString() })
        .eq('id', user.id);

      await supabase.from('audit_logs').insert([
        {
          actor_id: user.id,
          actor_email: user.email,
          actor_role: user.role || 'customer',
          action: 'BIOMETRIC_CREDENTIAL_ENROLLED',
          resource_type: 'biometric_credentials',
          resource_id: credentialId,
          status: 'SUCCESS',
          details: { device: getDeviceSensorLabel(), rpId },
        },
      ]);
    } catch {
      // Non-blocking sync
    }

    const profile: BiometricProfile = {
      credentialId,
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      enrolledAt: new Date().toISOString(),
      deviceLabel: getDeviceSensorLabel(),
      userVerification: 'required',
    };

    localStorage.setItem(BIO_LOCAL_HINT, JSON.stringify(profile));

    return {
      success: true,
      email: user.email,
      profile,
    };
  } catch (err: unknown) {
    const error = err as Error;
    if (error.name === 'NotAllowedError') {
      return { success: false, error: 'Fingerprint scan was canceled or rejected by the device.' };
    }
    return { success: false, error: error.message || 'Failed to complete biometric enrollment.' };
  }
}

/**
 * Authenticate using registered platform fingerprint sensor
 */
export async function authenticateWithBiometrics(): Promise<BiometricAuthResult> {
  try {
    const availability = await checkBiometricAvailability();
    if (!availability.isSupported || !availability.hasPlatformAuthenticator) {
      return {
        success: false,
        error: 'Biometric authentication is not supported or sensor is unavailable on this device.',
      };
    }

    if (!availability.storedProfile || !availability.storedProfile.credentialId) {
      return {
        success: false,
        error: 'No biometric credential registered on this device. Please sign in with your password to enroll.',
      };
    }

    const challengeBase64 = await generateServerChallenge(availability.storedProfile.userId, 'authentication');
    const challengeBuffer = base64UrlToBuffer(challengeBase64);

    const host = window.location.hostname;
    const rpId = host === 'localhost' || host === '127.0.0.1' ? host : host.split(':')[0];

    const credentialIdBuffer = base64UrlToBuffer(availability.storedProfile.credentialId);

    const getOptions: PublicKeyCredentialRequestOptions = {
      challenge: challengeBuffer,
      rpId,
      allowCredentials: [
        {
          id: credentialIdBuffer,
          type: 'public-key',
          transports: ['internal'],
        },
      ],
      userVerification: 'required',
      timeout: 60000,
    };

    const assertion = (await navigator.credentials.get({
      publicKey: getOptions,
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return { success: false, error: 'Biometric verification failed.' };
    }

    // Update last used timestamp in Supabase
    try {
      await supabase
        .from('biometric_credentials')
        .update({ last_used_at: new Date().toISOString() })
        .eq('credential_id', availability.storedProfile.credentialId);

      await supabase.from('audit_logs').insert([
        {
          actor_id: availability.storedProfile.userId,
          actor_email: availability.storedProfile.email,
          action: 'BIOMETRIC_SIGN_IN_SUCCESS',
          resource_type: 'biometric_credentials',
          resource_id: availability.storedProfile.credentialId,
          status: 'SUCCESS',
          details: { device: availability.sensorLabel },
        },
      ]);
    } catch {
      // Non-blocking sync
    }

    return {
      success: true,
      email: availability.storedProfile.email,
      profile: availability.storedProfile,
    };
  } catch (err: unknown) {
    const error = err as Error;
    if (error.name === 'NotAllowedError') {
      return { success: false, error: 'Fingerprint scan canceled. Please try again or use your password.' };
    }
    return { success: false, error: error.message || 'Biometric authentication failed.' };
  }
}

/**
 * Revoke and remove biometric credential from this device & server
 */
export async function revokeBiometricCredential(userId?: string): Promise<boolean> {
  try {
    const stored = localStorage.getItem(BIO_LOCAL_HINT);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed.credentialId) {
        await supabase
          .from('biometric_credentials')
          .update({ is_revoked: true })
          .eq('credential_id', parsed.credentialId);

        if (userId || parsed.userId) {
          await supabase.from('audit_logs').insert([
            {
              actor_id: userId || parsed.userId,
              actor_email: parsed.email,
              action: 'BIOMETRIC_CREDENTIAL_REVOKED',
              resource_type: 'biometric_credentials',
              resource_id: parsed.credentialId,
              status: 'SUCCESS',
            },
          ]);
        }
      }
    }
    localStorage.removeItem(BIO_LOCAL_HINT);
    return true;
  } catch {
    localStorage.removeItem(BIO_LOCAL_HINT);
    return false;
  }
}
