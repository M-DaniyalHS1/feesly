// Student form ke liye check karne wale rules.
// Yeh wahi rules hain jo database migration mein check constraints ke taur par bhi hain.
import { isValidMobile, normalizeMobile } from "@/lib/school-profile";

export type StudentValues = {
  name: string;
  father_name: string;
  roll_no: string;
  class_id: string;
  parent_phone: string;
};

export type StudentErrors = Partial<Record<keyof StudentValues, string>>;

function text(formData: FormData, key: string) {
  // faltu spaces hatao: "Ali   Khan " -> "Ali Khan"
  return String(formData.get(key) ?? "").trim().replace(/\s+/g, " ");
}

export function readStudentForm(formData: FormData): StudentValues {
  return {
    name: text(formData, "name"),
    father_name: text(formData, "father_name"),
    roll_no: text(formData, "roll_no"),
    class_id: text(formData, "class_id"),
    parent_phone: normalizeMobile(text(formData, "parent_phone")),
  };
}

export function checkStudent(v: StudentValues): StudentErrors {
  const e: StudentErrors = {};
  if (!v.name) e.name = "Student name is required.";
  else if (v.name.length > 100) e.name = "Keep it under 100 characters.";
  if (v.father_name.length > 100) e.father_name = "Keep it under 100 characters.";
  if (v.roll_no.length > 20) e.roll_no = "Keep it under 20 characters.";
  if (!v.class_id) e.class_id = "Please choose a class.";
  // Fee link isi number par jayega, is liye zaroori hai.
  if (!v.parent_phone) e.parent_phone = "Parent phone is required. The fee link goes to this number.";
  else if (!isValidMobile(v.parent_phone)) e.parent_phone = "Use 11 digits, like 03001234567.";
  return e;
}

// Search box ka text PostgREST filter mein jata hai. Comma, brackets wagera
// filter ka matlab badal sakte hain, is liye sirf safe characters rakhte hain.
export function cleanSearch(raw: string): string {
  return raw.replace(/[^\p{L}\p{N}\s.\-]/gu, " ").trim().replace(/\s+/g, " ").slice(0, 50);
}
