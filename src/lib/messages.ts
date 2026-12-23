// Parent ko jane wale SMS / WhatsApp message aur unke links.
// Koi paid SMS service ya WhatsApp API nahi: staff ke apne phone ki app
// khulti hai, message pehle se likha hota hai, staff sirf Send dabata hai.
import { formatDate, formatRupees } from "@/lib/fees";

export type ParentMessage = {
  studentName: string;
  className: string | null;
  schoolName: string;
  monthName: string;
  amount: number;
  dueDate: string | null;
};

function studentLabel(m: ParentMessage) {
  return m.className ? `${m.studentName} (${m.className})` : m.studentName;
}

// SMS mahnga na ho, is liye message chhota rakhein aur sirf sada (English) huroof.
export function feeMessage(m: ParentMessage, url: string): string {
  const due = m.dueDate ? ` Aakhri tareekh: ${formatDate(m.dueDate)}.` : "";
  return `Assalam o Alaikum! ${studentLabel(m)} ki ${m.monthName} ki fee ${formatRupees(m.amount)} hai.${due}\nFee yahan jama karein: ${url}\n${m.schoolName}`;
}

export function receiptMessage(m: ParentMessage, url: string): string {
  return `Assalam o Alaikum! ${studentLabel(m)} ki ${m.monthName} ki fee ${formatRupees(m.amount)} mil gayi hai. Shukriya!\nReceipt: ${url}\n${m.schoolName}`;
}

// "03001234567" -> "923001234567" (WhatsApp ko country code chahiye, + ya 0 nahi)
function internationalNumber(phone: string): string {
  return `92${phone.slice(1)}`;
}

export function whatsappUrl(phone: string, text: string): string {
  return `https://wa.me/${internationalNumber(phone)}?text=${encodeURIComponent(text)}`;
}

// "?&body=" iPhone aur Android dono par chalta hai.
export function smsUrl(phone: string, text: string): string {
  return `sms:+${internationalNumber(phone)}?&body=${encodeURIComponent(text)}`;
}
