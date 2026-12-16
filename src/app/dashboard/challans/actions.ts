"use server";

import { revalidatePath } from "next/cache";
import { getCurrentSchool } from "@/lib/current-school";
import { monthLabel, monthToDate, readMonth } from "@/lib/fees";

export type GenerateState = { error?: string; message?: string };

// Chune hue mahine ke liye sab active students ke challans banata hai.
// Database function duplicate nahi banata: jinka challan pehle se hai woh chhoot jate hain.
// Owner aur staff dono chala sakte hain. Fees sirf owner set karta hai.
export async function generateChallans(_prev: GenerateState, formData: FormData): Promise<GenerateState> {
  const month = readMonth(String(formData.get("month") ?? ""));
  const due = String(formData.get("due_date") ?? "");
  if (!month) return { error: "Please choose a month." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return { error: "Please choose a due date." };
  if (due < monthToDate(month)) return { error: "Due date cannot be before the month starts." };

  const { supabase, member } = await getCurrentSchool();
  if (!member) return { error: "No school found for your account." };

  const { data, error } = await supabase
    .rpc("generate_monthly_invoices", {
      sid: member.school_id,
      for_month: monthToDate(month),
      due,
    })
    .single<{ created: number; already_existed: number; skipped_zero_fee: number }>();

  if (error) {
    if (error.code === "22023") return { error: "Due date must be in this month or the next few months." };
    return { error: `Could not create challans: ${error.message}` };
  }

  revalidatePath("/dashboard", "layout");

  const parts = [`Created ${data.created} new ${data.created === 1 ? "challan" : "challans"} for ${monthLabel(month)}.`];
  if (data.already_existed) parts.push(`${data.already_existed} already had a challan, so they were skipped.`);
  if (data.skipped_zero_fee)
    parts.push(`${data.skipped_zero_fee} skipped because their fee is Rs 0. Set class fees on the Fee setup page.`);
  return { message: parts.join(" ") };
}
