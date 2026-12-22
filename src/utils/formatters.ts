/**
 * Pure Utility Formatters for Currency, Dates, Numbers
 */

export interface FormatRupiahOptions {
  /** Maximum fraction digits. Defaults to the locale default (3). */
  maximumFractionDigits?: number;
  /** Place the minus sign before the symbol ("-Rp 2.500") instead of after it ("Rp -2.500"). */
  signBeforeSymbol?: boolean;
}

export const formatRupiah = (
  amount: number | string | undefined | null,
  options: FormatRupiahOptions = {},
): string => {
  const numeric = typeof amount === 'string' ? parseFloat(amount) : Number(amount || 0);
  if (isNaN(numeric)) return 'Rp 0';
  const { maximumFractionDigits, signBeforeSymbol = false } = options;
  const format = (n: number) =>
    n.toLocaleString('id-ID', maximumFractionDigits === undefined ? undefined : { maximumFractionDigits });
  if (signBeforeSymbol && numeric < 0) return `-Rp ${format(-numeric)}`;
  return `Rp ${format(numeric)}`;
};

export const formatDate = (dateInput: string | Date | undefined | null): string => {
  if (!dateInput) return '-';
  try {
    const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    return d.toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return String(dateInput);
  }
};

export const formatDateTime = (dateInput: string | Date | undefined | null): string => {
  if (!dateInput) return '-';
  try {
    const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    return d.toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(dateInput);
  }
};

export const formatNumber = (num: number | string | undefined | null): string => {
  const numeric = typeof num === 'string' ? parseFloat(num) : Number(num || 0);
  if (isNaN(numeric)) return '0';
  return numeric.toLocaleString('id-ID');
};

