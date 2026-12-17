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

// ---------- Staff verify + receipt ----------

// Har tareeqe ka naam (staff list aur receipt par). Cash task 8 mein aayega.
export const METHOD_LABEL: Record<string, string> = {
  raast: "Raast / Bank app",
  jazzcash: "JazzCash",
  easypaisa: "Easypaisa",
  bank: "Bank transfer",
  cash: "Cash",
};

export const REJECT_REASON_MAX = 200;

// Receipt number "R-000012" ki shakal mein.
export function receiptLabel(n: number): string {
  return `R-${String(n).padStart(6, "0")}`;
}

// Pakistan time mein tareekh + waqt, misal "17 Dec 2026, 10:45 am".
export function formatDateTime(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

// get_receipt_by_token() ka jawab.
export type PublicReceipt = {
  school_name: string;
  school_logo_url: string | null;
  school_phone: string | null;
  school_address: string | null;
  student_name: string;
  father_name: string | null;
  class_name: string | null;
  roll_no: string | null;
  month: string;
  amount: number;
  method: string;
  txn_id: string | null;
  receipt_no: number;
  paid_at: string;
};
