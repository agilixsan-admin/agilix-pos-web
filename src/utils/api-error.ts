/**
 * Turns API error payloads into one readable Indonesian sentence.
 *
 * The backend's ValidationPipe returns `message` as an array of
 * class-validator strings (e.g. ["outletId should not be empty",
 * "outletId must be a UUID"]). Rendering that array directly glues the
 * strings together, so we translate the common ones, keep one message per
 * field, and join them.
 */

const FIELD_LABELS: Record<string, string> = {
  outletId: 'Outlet',
  openingCash: 'Modal awal',
  closingCash: 'Uang fisik akhir',
  amount: 'Nominal',
  notes: 'Catatan',
  name: 'Nama',
  email: 'Email',
  phone: 'Nomor telepon',
  password: 'Password',
  productId: 'Produk',
  tableId: 'Meja',
  quantity: 'Jumlah',
  price: 'Harga',
};

const labelFor = (field: string): string => {
  const leaf = field.split('.').pop() ?? field;
  return FIELD_LABELS[leaf] ?? leaf;
};

const RULES: Array<[RegExp, (field: string, ...rest: string[]) => string]> = [
  [/^property (\S+) should not exist$/, (f) => `Kolom ${labelFor(f)} tidak dikenali`],
  [/^(\S+) should not be empty$/, (f) => `${labelFor(f)} wajib diisi`],
  [/^(\S+) must be a UUID$/, (f) => `${labelFor(f)} tidak valid`],
  [/^(\S+) must be an email$/, (f) => `${labelFor(f)} harus berupa email yang valid`],
  [/^(\S+) must be a string$/, (f) => `${labelFor(f)} harus berupa teks`],
  [/^(\S+) must be (?:a number|an integer number)/, (f) => `${labelFor(f)} harus berupa angka`],
  [/^(\S+) must be a boolean value$/, (f) => `${labelFor(f)} harus bernilai ya/tidak`],
  [/^(\S+) must not be less than (\S+)$/, (f, n) => `${labelFor(f)} tidak boleh kurang dari ${n}`],
  [/^(\S+) must not be greater than (\S+)$/, (f, n) => `${labelFor(f)} tidak boleh lebih dari ${n}`],
  [/^(\S+) must be one of the following values: (.+)$/, (f, v) => `${labelFor(f)} harus salah satu dari: ${v}`],
];

const translate = (message: string): { field: string | null; text: string } => {
  for (const [pattern, build] of RULES) {
    const match = pattern.exec(message.trim());
    if (match) {
      const [, field, ...rest] = match;
      return { field, text: build(field, ...rest) };
    }
  }
  return { field: null, text: message.trim() };
};

/** Normalizes an API `message` (string or string[]) into one readable string. */
export function formatApiMessage(message: unknown): string | undefined {
  if (typeof message === 'string') return message.trim() || undefined;
  if (!Array.isArray(message)) return undefined;

  const seenFields = new Set<string>();
  const parts: string[] = [];
  for (const raw of message) {
    if (typeof raw !== 'string' || !raw.trim()) continue;
    const { field, text } = translate(raw);
    if (field) {
      // One message per field is enough (e.g. "empty" already implies "not a UUID").
      if (seenFields.has(field)) continue;
      seenFields.add(field);
    }
    if (!parts.includes(text)) parts.push(text);
  }
  if (parts.length === 0) return undefined;
  return `Data tidak valid: ${parts.join('; ')}.`;
}

/** Reads a readable message from an axios-style error, or returns the fallback. */
export function getApiErrorMessage(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: { message?: unknown } } })?.response?.data;
  return formatApiMessage(data?.message) ?? fallback;
}
