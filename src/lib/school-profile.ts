// School profile form ke liye chhote helpers: numbers saaf karna aur check karna.
// Yeh wahi rules hain jo database migration mein check constraints ke taur par bhi hain.

export const LOGO_MAX_BYTES = 1024 * 1024; // 1 MB
export const LOGO_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

// "0300-123 4567", "+92 300 1234567", "923001234567" -> "03001234567"
export function normalizeMobile(raw: string): string {
  let v = raw.replace(/[\s-]/g, "");
  if (v.startsWith("+92")) v = "0" + v.slice(3);
  else if (v.startsWith("92") && v.length === 12) v = "0" + v.slice(2);
  return v;
}

export function isValidMobile(v: string): boolean {
  return /^03\d{9}$/.test(v);
}

// Raast ID: mobile number ya IBAN (PK + 22 characters).
export function normalizeRaastId(raw: string): string {
  const v = raw.replace(/[\s-]/g, "").toUpperCase();
  return v.startsWith("PK") ? v : normalizeMobile(v);
}

export function isValidRaastId(v: string): boolean {
  return isValidMobile(v) || /^PK\d{2}[A-Z0-9]{20}$/.test(v);
}

// schools table ki woh columns jo settings page par dikhti hain.
export type SchoolRow = {
  name: string;
  phone: string | null;
  address: string | null;
  logo_url: string | null;
  account_title: string | null;
  raast_id: string | null;
  jazzcash_number: string | null;
  easypaisa_number: string | null;
};
