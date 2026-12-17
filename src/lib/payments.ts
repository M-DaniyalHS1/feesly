// Parent payment page ke helpers. Yehi rules database function
// submit_payment_proof() aur storage bucket "payment-proofs" mein bhi hain.

export const PROOF_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const PROOF_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export const PAY_METHODS = {
  raast: { en: "Raast / Bank app", ur: "راست / بینک ایپ" },
  jazzcash: { en: "JazzCash", ur: "جاز کیش" },
  easypaisa: { en: "Easypaisa", ur: "ایزی پیسہ" },
} as const;
export type PayMethod = keyof typeof PAY_METHODS;

export function isPayMethod(v: string): v is PayMethod {
  return Object.hasOwn(PAY_METHODS, v);
}

// "ab 12 cd" -> "AB12CD"
export function cleanTxnId(raw: string): string {
  return raw.replace(/\s/g, "").toUpperCase();
}

export function isValidTxnId(v: string): boolean {
  return /^[A-Z0-9-]{4,40}$/.test(v);
}

// public_token hamesha uuid hota hai. Ghalat shakal par database tak jane ki zaroorat nahi.
export function isToken(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

// get_invoice_by_token() ka jawab.
export type PublicInvoice = {
  school_name: string;
  school_logo_url: string | null;
  school_phone: string | null;
  account_title: string | null;
  raast_id: string | null;
  jazzcash_number: string | null;
  easypaisa_number: string | null;
  student_name: string;
  father_name: string | null;
  class_name: string | null;
  roll_no: string | null;
  month: string; // "2026-12-01"
  amount: number;
  due_date: string | null;
  status: "unpaid" | "pending_verification" | "paid";
  last_submitted_at: string | null;
  can_submit: boolean;
};
