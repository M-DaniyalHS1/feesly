"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  LOGO_MAX_BYTES,
  LOGO_TYPES,
  isValidMobile,
  isValidRaastId,
  normalizeMobile,
  normalizeRaastId,
} from "@/lib/school-profile";

export type ProfileValues = {
  name: string;
  phone: string;
  address: string;
  account_title: string;
  raast_id: string;
  jazzcash_number: string;
  easypaisa_number: string;
};

export type ProfileState = {
  error?: string;
  message?: string;
  fieldErrors?: Partial<Record<keyof ProfileValues | "logo", string>>;
  // Galti ho to user ka likha hua wapas form mein dikhane ke liye.
  values?: ProfileValues;
};

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

// Settings form save karta hai. Sirf school ka owner yeh kar sakta hai.
// Database (RLS) bhi yahi rule lagata hai, yeh check sirf achha error dikhane ke liye hai.
export async function saveSchoolProfile(
  _prev: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const values: ProfileValues = {
    name: text(formData, "name"),
    phone: text(formData, "phone"),
    address: text(formData, "address"),
    account_title: text(formData, "account_title"),
    raast_id: normalizeRaastId(text(formData, "raast_id")),
    jazzcash_number: normalizeMobile(text(formData, "jazzcash_number")),
    easypaisa_number: normalizeMobile(text(formData, "easypaisa_number")),
  };

  // ---------- Check karo ----------
  const fieldErrors: ProfileState["fieldErrors"] = {};
  if (!values.name) fieldErrors.name = "School name is required.";
  else if (values.name.length > 120) fieldErrors.name = "Keep it under 120 characters.";
  if (values.phone.length > 30) fieldErrors.phone = "Keep it under 30 characters.";
  if (values.address.length > 300) fieldErrors.address = "Keep it under 300 characters.";
  if (values.account_title.length > 100)
    fieldErrors.account_title = "Keep it under 100 characters.";
  if (values.raast_id && !isValidRaastId(values.raast_id))
    fieldErrors.raast_id = "Use a mobile number (03XXXXXXXXX) or an IBAN (PK...).";
  if (values.jazzcash_number && !isValidMobile(values.jazzcash_number))
    fieldErrors.jazzcash_number = "Use 11 digits, like 03001234567.";
  if (values.easypaisa_number && !isValidMobile(values.easypaisa_number))
    fieldErrors.easypaisa_number = "Use 11 digits, like 03001234567.";

  const hasAccount = values.raast_id || values.jazzcash_number || values.easypaisa_number;
  if (hasAccount && !values.account_title)
    fieldErrors.account_title = "Parents check this name before paying. Please add it.";

  const logo = formData.get("logo");
  const logoFile = logo instanceof File && logo.size > 0 ? logo : null;
  if (logoFile) {
    if (!LOGO_TYPES[logoFile.type]) fieldErrors.logo = "Logo must be a PNG, JPG or WEBP image.";
    else if (logoFile.size > LOGO_MAX_BYTES) fieldErrors.logo = "Logo must be under 1 MB.";
  }

  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  // ---------- Kaun hai, kis school ka owner hai? ----------
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { error: "Please log in again.", values };

  const { data: member } = await supabase
    .from("school_members")
    .select("school_id, role")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  if (!member) return { error: "No school found for your account.", values };
  if (member.role !== "owner")
    return { error: "Only the school owner can change these settings.", values };

  const schoolId: string = member.school_id;

  // ---------- Logo upload (agar naya diya hai) ----------
  let logoUrl: string | undefined;
  if (logoFile) {
    // Har dafa naya file naam, taake browser purana logo cache se na dikhaye.
    const path = `${schoolId}/logo-${Date.now()}.${LOGO_TYPES[logoFile.type]}`;
    const bucket = supabase.storage.from("school-logos");

    const { error: uploadError } = await bucket.upload(path, logoFile, {
      contentType: logoFile.type,
      upsert: false,
    });
    if (uploadError) return { error: `Logo upload failed: ${uploadError.message}`, values };

    logoUrl = bucket.getPublicUrl(path).data.publicUrl;

    // Purane logo files hata do (sirf isi school ke folder se).
    const { data: oldFiles } = await bucket.list(schoolId);
    const toRemove = (oldFiles ?? [])
      .map((f) => `${schoolId}/${f.name}`)
      .filter((p) => p !== path);
    if (toRemove.length > 0) await bucket.remove(toRemove);
  }

  // ---------- Database mein save ----------
  const { error } = await supabase
    .from("schools")
    .update({
      name: values.name,
      phone: values.phone || null,
      address: values.address || null,
      account_title: values.account_title || null,
      raast_id: values.raast_id || null,
      jazzcash_number: values.jazzcash_number || null,
      easypaisa_number: values.easypaisa_number || null,
      ...(logoUrl ? { logo_url: logoUrl } : {}),
    })
    .eq("id", schoolId);

  if (error) return { error: `Could not save: ${error.message}`, values };

  revalidatePath("/dashboard", "layout");
  return { message: "Saved.", values };
}
