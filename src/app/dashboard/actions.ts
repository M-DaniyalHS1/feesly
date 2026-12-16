"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Login user ke liye naya school banata hai (database function create_school).
export async function createSchool(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_school", { school_name: name });
  if (error) throw new Error(error.message);

  revalidatePath("/dashboard");
}
