"use server";

import { revalidatePath } from "next/cache";
import { getCurrentSchool } from "@/lib/current-school";

export type ClassState = { error?: string; message?: string };

// Database error ko aasaan zabaan mein badalta hai.
function friendlyError(error: { code?: string; message: string }) {
  if (error.code === "23505") return "A class with this name already exists.";
  return `Could not save: ${error.message}`;
}

function readName(formData: FormData) {
  // "class  5 - A" -> "class 5 - A" (faltu spaces hatao)
  return String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
}

function checkName(name: string) {
  if (!name) return "Class name is required.";
  if (name.length > 50) return "Keep it under 50 characters.";
  return null;
}

// Nayi class banata hai. Owner aur staff dono kar sakte hain.
export async function addClass(_prev: ClassState, formData: FormData): Promise<ClassState> {
  const name = readName(formData);
  const problem = checkName(name);
  if (problem) return { error: problem };

  const { supabase, member } = await getCurrentSchool();
  if (!member) return { error: "No school found for your account." };

  const { error } = await supabase
    .from("classes")
    .insert({ school_id: member.school_id, name });
  if (error) return { error: friendlyError(error) };

  revalidatePath("/dashboard", "layout");
  return { message: `Added ${name}.` };
}

// Class ka naam badalta hai. RLS ki wajah se doosre school ki class update hi nahi hogi.
export async function renameClass(_prev: ClassState, formData: FormData): Promise<ClassState> {
  const id = String(formData.get("id") ?? "");
  const name = readName(formData);
  const problem = checkName(name);
  if (problem) return { error: problem };

  const { supabase, member } = await getCurrentSchool();
  if (!member) return { error: "No school found for your account." };

  const { data, error } = await supabase
    .from("classes")
    .update({ name })
    .eq("id", id)
    .eq("school_id", member.school_id)
    .select("id");
  if (error) return { error: friendlyError(error) };
  if (!data?.length) return { error: "Class not found." };

  revalidatePath("/dashboard", "layout");
  return { message: "Saved." };
}
