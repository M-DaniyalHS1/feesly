"use server";

import { revalidatePath } from "next/cache";
import { getCurrentSchool } from "@/lib/current-school";
import { checkRupees, parseRupees } from "@/lib/fees";

export type FeeState = { error?: string; message?: string };

// Database ka error aasaan zabaan mein.
function friendlyError(error: { code?: string; message: string }) {
  if (error.code === "42501") return "Only the school owner can change fees.";
  return `Could not save: ${error.message}`;
}

// Class ki monthly fee set karta hai. Sirf owner (database trigger bhi yahi check karta hai).
export async function saveClassFee(_prev: FeeState, formData: FormData): Promise<FeeState> {
  const id = String(formData.get("id") ?? "");
  const fee = parseRupees(formData.get("monthly_fee")) ?? 0;
  const problem = checkRupees(fee, "Fee");
  if (problem) return { error: problem };

  const { supabase, member } = await getCurrentSchool();
  if (!member) return { error: "No school found for your account." };
  if (member.role !== "owner") return { error: "Only the school owner can change fees." };

  const { data, error } = await supabase
    .from("classes")
    .update({ monthly_fee: fee })
    .eq("id", id)
    .eq("school_id", member.school_id)
    .select("id");
  if (error) return { error: friendlyError(error) };
  if (!data?.length) return { error: "Class not found." };

  revalidatePath("/dashboard", "layout");
  return { message: "Saved." };
}

// Ek student ki alag fee aur discount. Alag fee khali = class wali fee.
export async function saveStudentFee(_prev: FeeState, formData: FormData): Promise<FeeState> {
  const id = String(formData.get("id") ?? "");
  const customFee = parseRupees(formData.get("custom_fee"));
  const discount = parseRupees(formData.get("fee_discount")) ?? 0;
  const problem = checkRupees(customFee, "Own fee") ?? checkRupees(discount, "Discount");
  if (problem) return { error: problem };

  const { supabase, member } = await getCurrentSchool();
  if (!member) return { error: "No school found for your account." };
  if (member.role !== "owner") return { error: "Only the school owner can change fees." };

  const { data, error } = await supabase
    .from("students")
    .update({ custom_fee: customFee, fee_discount: discount })
    .eq("id", id)
    .eq("school_id", member.school_id)
    .select("id");
  if (error) return { error: friendlyError(error) };
  if (!data?.length) return { error: "Student not found." };

  revalidatePath("/dashboard", "layout");
  return { message: "Saved. New challans will use this fee." };
}
