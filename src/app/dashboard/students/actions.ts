"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentSchool } from "@/lib/current-school";
import {
  checkStudent,
  readStudentForm,
  type StudentErrors,
  type StudentValues,
} from "@/lib/students";

export type StudentState = {
  error?: string;
  fieldErrors?: StudentErrors;
  // Galti ho to user ka likha hua wapas form mein dikhane ke liye.
  values?: StudentValues;
};

// Naya student add karta hai (id khali ho) ya purana update karta hai.
// Owner aur staff dono kar sakte hain. RLS ensure karti hai ke sirf apne school ka data badle.
export async function saveStudent(_prev: StudentState, formData: FormData): Promise<StudentState> {
  const id = String(formData.get("id") ?? "");
  const values = readStudentForm(formData);
  const fieldErrors = checkStudent(values);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  const { supabase, member } = await getCurrentSchool();
  if (!member) return { error: "No school found for your account.", values };

  const row = {
    name: values.name,
    father_name: values.father_name || null,
    roll_no: values.roll_no || null,
    class_id: values.class_id,
    parent_phone: values.parent_phone,
  };

  const { error } = id
    ? await supabase.from("students").update(row).eq("id", id).eq("school_id", member.school_id)
    : await supabase.from("students").insert({ ...row, school_id: member.school_id });

  if (error) {
    if (error.code === "23505")
      return { fieldErrors: { roll_no: "Another student in this class has this roll no." }, values };
    if (error.code === "23503")
      return { fieldErrors: { class_id: "Please choose a class from the list." }, values };
    return { error: `Could not save: ${error.message}`, values };
  }

  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/students?class=${values.class_id}`);
}

// Student ko inactive (school chhor gaya) ya dobara active karta hai.
// Delete nahi karte, taake purani fee history bachi rahe.
export async function setStudentActive(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "true";

  const { supabase, member } = await getCurrentSchool();
  if (!member) return;

  const { error } = await supabase
    .from("students")
    .update({ is_active: active })
    .eq("id", id)
    .eq("school_id", member.school_id);
  if (error) throw new Error(error.message);

  revalidatePath("/dashboard", "layout");
}
