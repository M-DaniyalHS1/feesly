"use server";

import { revalidatePath } from "next/cache";
import { getCurrentSchool } from "@/lib/current-school";
import { REJECT_REASON_MAX, receiptLabel } from "@/lib/payments";

export type VerifyState = { error?: string; message?: string; done?: "approved" | "rejected" };

const UUID = /^[0-9a-f-]{36}$/i;

// Approve: database function payment "verified", challan "paid" karta hai
// aur receipt number lagata hai. Amount app se nahi jata.
export async function approvePayment(_prev: VerifyState, formData: FormData): Promise<VerifyState> {
  const id = String(formData.get("payment_id") ?? "");
  if (!UUID.test(id)) return { error: "Payment not found." };

  const { supabase, member } = await getCurrentSchool();
  if (!member) return { error: "No school found for your account." };

  const { data, error } = await supabase.rpc("verify_payment", { pid: id });
  if (error) return { error: friendly(error.message) };

  revalidatePath("/dashboard", "layout");
  return { done: "approved", message: `Approved. Receipt ${receiptLabel(Number(data))} is ready.` };
}

export async function rejectPayment(_prev: VerifyState, formData: FormData): Promise<VerifyState> {
  const id = String(formData.get("payment_id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!UUID.test(id)) return { error: "Payment not found." };
  if (reason.length > REJECT_REASON_MAX) return { error: `Reason is too long (max ${REJECT_REASON_MAX} letters).` };

  const { supabase, member } = await getCurrentSchool();
  if (!member) return { error: "No school found for your account." };

  const { error } = await supabase.rpc("reject_payment", { pid: id, reason });
  if (error) return { error: friendly(error.message) };

  revalidatePath("/dashboard", "layout");
  return { done: "rejected", message: "Rejected. The parent can send the details again." };
}

// Database ke apne messages already saaf English hain. Baqi par general message.
function friendly(msg: string): string {
  const known = ["Payment not found", "This payment was already checked", "This challan is already paid"];
  return known.find((k) => msg.includes(k)) ? `${msg}. Refresh the page.` : `Something went wrong: ${msg}`;
}
