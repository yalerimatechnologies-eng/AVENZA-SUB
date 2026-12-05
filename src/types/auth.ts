export type NigerianState =
  | 'Abia' | 'Adamawa' | 'Akwa Ibom' | 'Anambra' | 'Bauchi' | 'Bayelsa' | 'Benue' | 'Borno'
  | 'Cross River' | 'Delta' | 'Ebonyi' | 'Edo' | 'Ekiti' | 'Enugu' | 'FCT - Abuja' | 'Gombe'
  | 'Imo' | 'Jigawa' | 'Kaduna' | 'Kano' | 'Katsina' | 'Kebbi' | 'Kogi' | 'Kwara'
  | 'Lagos' | 'Nasarawa' | 'Niger' | 'Ogun' | 'Ondo' | 'Osun' | 'Oyo' | 'Plateau'
  | 'Rivers' | 'Sokoto' | 'Taraba' | 'Yobe' | 'Zamfara';

export interface NigerianStateOption {
  value: NigerianState;
  label: string;
}

export const NIGERIAN_STATES: NigerianStateOption[] = [
  { value: 'Abia', label: 'Abia' },
  { value: 'Adamawa', label: 'Adamawa' },
  { value: 'Akwa Ibom', label: 'Akwa Ibom' },
  { value: 'Anambra', label: 'Anambra' },
  { value: 'Bauchi', label: 'Bauchi' },
  { value: 'Bayelsa', label: 'Bayelsa' },
  { value: 'Benue', label: 'Benue' },
  { value: 'Borno', label: 'Borno' },
  { value: 'Cross River', label: 'Cross River' },
  { value: 'Delta', label: 'Delta' },
  { value: 'Ebonyi', label: 'Ebonyi' },
  { value: 'Edo', label: 'Edo' },
  { value: 'Ekiti', label: 'Ekiti' },
  { value: 'Enugu', label: 'Enugu' },
  { value: 'FCT - Abuja', label: 'FCT - Abuja' },
  { value: 'Gombe', label: 'Gombe' },
  { value: 'Imo', label: 'Imo' },
  { value: 'Jigawa', label: 'Jigawa' },
  { value: 'Kaduna', label: 'Kaduna' },
  { value: 'Kano', label: 'Kano' },
  { value: 'Katsina', label: 'Katsina' },
  { value: 'Kebbi', label: 'Kebbi' },
  { value: 'Kogi', label: 'Kogi' },
  { value: 'Kwara', label: 'Kwara' },
  { value: 'Lagos', label: 'Lagos' },
  { value: 'Nasarawa', label: 'Nasarawa' },
  { value: 'Niger', label: 'Niger' },
  { value: 'Ogun', label: 'Ogun' },
  { value: 'Ondo', label: 'Ondo' },
  { value: 'Osun', label: 'Osun' },
  { value: 'Oyo', label: 'Oyo' },
  { value: 'Plateau', label: 'Plateau' },
  { value: 'Rivers', label: 'Rivers' },
  { value: 'Sokoto', label: 'Sokoto' },
  { value: 'Taraba', label: 'Taraba' },
  { value: 'Yobe', label: 'Yobe' },
  { value: 'Zamfara', label: 'Zamfara' },
];

export type AccountTier = 'starter' | 'reseller' | 'api_partner';

export interface PhoneValidationResult {
  valid: boolean;
  isValid: boolean;
  normalized: string;
  formatted: string;
  message?: string;
}

export function validateNigerianPhone(rawPhone: string): PhoneValidationResult {
  const cleaned = rawPhone.replace(/\D/g, '');
  let normalized = '';

  if (cleaned.startsWith('234') && cleaned.length === 13) {
    normalized = '0' + cleaned.slice(3);
  } else if (cleaned.startsWith('0') && cleaned.length === 11) {
    normalized = cleaned;
  } else if (cleaned.length === 10) {
    normalized = '0' + cleaned;
  } else {
    return {
      valid: false,
      isValid: false,
      normalized: '',
      formatted: rawPhone,
      message: 'Phone number must be a valid 11-digit Nigerian number (e.g. 08012345678).',
    };
  }

  return {
    valid: true,
    isValid: true,
    normalized,
    formatted: normalized,
  };
}

export interface PasswordStrengthResult {
  score: number;
  label: 'Weak' | 'Fair' | 'Good' | 'Strong';
  hasMinLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  let score = 0;
  if (password.length >= 6) score++;
  if (hasMinLength && (hasUppercase || hasNumber)) score++;
  if (hasMinLength && hasUppercase && hasLowercase && hasNumber) score++;
  if (hasMinLength && hasUppercase && hasLowercase && hasNumber && hasSpecial) score++;

  let label: 'Weak' | 'Fair' | 'Good' | 'Strong' = 'Weak';
  if (score >= 4) label = 'Strong';
  else if (score === 3) label = 'Good';
  else if (score === 2) label = 'Fair';

  return {
    score,
    label,
    hasMinLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecial,
  };
}
