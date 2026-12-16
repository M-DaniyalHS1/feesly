// Fee aur challan ke chhote helpers. Amounts hamesha poore rupees (integer).

export const MAX_FEE = 1_000_000;

// "3,000" ya " 3000 " -> 3000. Khali -> null. Ghalat -> NaN.
export function parseRupees(raw: FormDataEntryValue | null): number | null {
  const s = String(raw ?? "").replace(/[,\s]/g, "").replace(/^rs\.?/i, "");
  if (!s) return null;
  if (!/^\d+$/.test(s)) return Number.NaN;
  return Number.parseInt(s, 10);
}

export function checkRupees(n: number | null, label: string): string | null {
  if (n === null) return null;
  if (Number.isNaN(n)) return `${label}: use whole rupees only, like 3000.`;
  if (n > MAX_FEE) return `${label}: too large.`;
  return null;
}

export function formatRupees(n: number): string {
  return `Rs ${n.toLocaleString("en-PK")}`;
}

// Student ki asli monthly fee. Yahi formula database function mein bhi hai.
export function effectiveFee(classFee: number, customFee: number | null, discount: number): number {
  return Math.max((customFee ?? classFee) - discount, 0);
}

// ---------- Mahine (month) ----------
// URL mein mahina "2026-12" ki shakal mein aata hai. Database mein "2026-12-01".

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

// Pakistan ka aaj ka mahina, misal "2026-12".
export function currentMonth(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  return `${y}-${m}`;
}

export function readMonth(raw: string | undefined | null): string | null {
  const s = String(raw ?? "");
  return MONTH.test(s) ? s : null;
}

export function monthToDate(month: string): string {
  return `${month}-01`;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// Pichla / agla mahina: "2026-12" + 1 -> "2027-01".
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

// Default due date: mahine ki 10 tareekh.
export function defaultDueDate(month: string): string {
  return `${month}-10`;
}

export function formatDate(iso: string | null): string {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
