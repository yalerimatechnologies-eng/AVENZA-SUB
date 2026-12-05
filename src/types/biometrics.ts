export interface BiometricProfile {
  credentialId: string;
  userId: string;
  email: string;
  fullName: string;
  enrolledAt: string;
  lastUsedAt?: string;
  deviceLabel: string;
  userVerification: 'required' | 'preferred';
}

export interface BiometricAvailability {
  isSupported: boolean;
  hasPlatformAuthenticator: boolean;
  isEnrolled: boolean;
  storedProfile: BiometricProfile | null;
  sensorLabel: string;
}

export interface BiometricAuthResult {
  success: boolean;
  email?: string;
  error?: string;
  profile?: BiometricProfile;
}
