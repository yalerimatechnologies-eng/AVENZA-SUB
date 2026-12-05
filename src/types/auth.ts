export type AuthPortalMode = 'customer' | 'super_admin';

export interface CustomerRegistrationPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  stateOfResidence: string;
  accountType: 'personal' | 'agent' | 'enterprise';
  transactionPin: string;
  referralCode?: string;
}

export interface NigerianStateOption {
  code: string;
  name: string;
  zone: string;
}

export const NIGERIAN_STATES: NigerianStateOption[] = [
  { code: 'AB', name: 'Abia', zone: 'South East' },
  { code: 'AD', name: 'Adamawa', zone: 'North East' },
  { code: 'AK', name: 'Akwa Ibom', zone: 'South South' },
  { code: 'AN', name: 'Anambra', zone: 'South East' },
  { code: 'BA', name: 'Bauchi', zone: 'North East' },
  { code: 'BY', name: 'Bayelsa', zone: 'South South' },
  { code: 'BE', name: 'Benue', zone: 'North Central' },
  { code: 'BO', name: 'Borno', zone: 'North East' },
  { code: 'CR', name: 'Cross River', zone: 'South South' },
  { code: 'DE', name: 'Delta', zone: 'South South' },
  { code: 'EB', name: 'Ebonyi', zone: 'South East' },
  { code: 'ED', name: 'Edo', zone: 'South South' },
  { code: 'EK', name: 'Ekiti', zone: 'South West' },
  { code: 'EN', name: 'Enugu', zone: 'South East' },
  { code: 'FC', name: 'FCT - Abuja', zone: 'North Central' },
  { code: 'GO', name: 'Gombe', zone: 'North East' },
  { code: 'IM', name: 'Imo', zone: 'South East' },
  { code: 'JI', name: 'Jigawa', zone: 'North West' },
  { code: 'KD', name: 'Kaduna', zone: 'North West' },
  { code: 'KN', name: 'Kano', zone: 'North West' },
  { code: 'KT', name: 'Katsina', zone: 'North West' },
  { code: 'KE', name: 'Kebbi', zone: 'North West' },
  { code: 'KO', name: 'Kogi', zone: 'North Central' },
  { code: 'KW', name: 'Kwara', zone: 'North Central' },
  { code: 'LA', name: 'Lagos', zone: 'South West' },
  { code: 'NA', name: 'Nasarawa', zone: 'North Central' },
  { code: 'NI', name: 'Niger', zone: 'North Central' },
  { code: 'OG', name: 'Ogun', zone: 'South West' },
  { code: 'ON', name: 'Ondo', zone: 'South West' },
  { code: 'OS', name: 'Osun', zone: 'South West' },
  { code: 'OY', name: 'Oyo', zone: 'South West' },
  { code: 'PL', name: 'Plateau', zone: 'North Central' },
  { code: 'RI', name: 'Rivers', zone: 'South South' },
  { code: 'SO', name: 'Sokoto', zone: 'North West' },
  { code: 'TA', name: 'Taraba', zone: 'North East' },
  { code: 'YO', name: 'Yobe', zone: 'North East' },
  { code: 'ZA', name: 'Zamfara', zone: 'North West' }
];

export function validateNigerianPhone(phone: string): { valid: boolean; normalized: string } {
  const cleaned = phone.replace(/[\s\-()]/g, '');
  if (/^0[789][01]\d{8}$/.test(cleaned)) {
    return { valid: true, normalized: `+234${cleaned.substring(1)}` };
  }
  if (/^\+234[789][01]\d{8}$/.test(cleaned)) {
    return { valid: true, normalized: cleaned };
  }
  if (/^234[789][01]\d{8}$/.test(cleaned)) {
    return { valid: true, normalized: `+${cleaned}` };
  }
  return { valid: false, normalized: cleaned };
}

export function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
  };
} {
  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSpecial: /[^A-Za-z0-9]/.test(password),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const labels = ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong', 'Institutional Grade'];
  return {
    score,
    label: labels[score] || 'Very Weak',
    checks,
  };
}
