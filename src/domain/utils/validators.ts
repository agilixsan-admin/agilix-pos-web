/**
 * Shared form validators. Rules must stay identical to the backend
 * (aglix-pos-service: src/common/validators/password-policy.ts) and the Console app.
 */

export const EMAIL_REGEX =
  /^[^\s@]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;
export const EMAIL_INVALID_MESSAGE = 'Format email tidak valid';

/** Trim + lowercase, as the backend does before validating/storing. */
export const normalizeEmail = (value: string): string => value.trim().toLowerCase();

export const isValidEmail = (value: string): boolean => EMAIL_REGEX.test(normalizeEmail(value));

/**
 * Inline error for an email input. Empty values return null (use `required`
 * / a separate check for mandatory fields), so optional fields validate only when filled.
 */
export const getEmailError = (value: string | null | undefined): string | null => {
  if (!value || !value.trim()) return null;
  return isValidEmail(value) ? null : EMAIL_INVALID_MESSAGE;
};

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_POLICY_REGEX = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,128}$/;
export const PASSWORD_POLICY_MESSAGE =
  'Password minimal 8 karakter dan harus mengandung huruf, angka, dan simbol';

export interface PasswordCheck {
  key: 'length' | 'letter' | 'digit' | 'symbol';
  label: string;
  passed: boolean;
}

export const getPasswordChecks = (value: string): PasswordCheck[] => [
  {
    key: 'length',
    label: 'Minimal 8 karakter',
    passed: value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH,
  },
  { key: 'letter', label: 'Mengandung huruf', passed: /[A-Za-z]/.test(value) },
  { key: 'digit', label: 'Mengandung angka', passed: /\d/.test(value) },
  { key: 'symbol', label: 'Mengandung simbol', passed: /[^A-Za-z\d]/.test(value) },
];

export const isValidPassword = (value: string): boolean => PASSWORD_POLICY_REGEX.test(value);
