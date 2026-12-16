"use server";

import { revalidatePath } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { PROOF_MAX_BYTES, PROOF_TYPES, cleanTxnId, isPayMethod, isToken, isValidTxnId } from "@/lib/payments";

export type ProofState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: { method?: string; txn_id?: string; proof?: string };
  values?: { method: string; txn_id: string };
};

// Database ke error ko parent ke liye asaan English + Urdu mein.
const DB_ERRORS: Record<string, string> = {
  P0002: "This link is not valid. / یہ لنک درست نہیں۔",
  "54000": "Too many tries. Please contact the school. / بہت زیادہ کوشش، اسکول سے رابطہ کریں۔",
  "23505": "This transaction ID was already sent. / یہ ٹرانزیکشن آئی ڈی پہلے بھیجی جا چکی ہے۔",
};

// Parent ka txn ID / screenshot jama karta hai. Login nahi chahiye: token hi ijazat hai.
// Asli rok-tok (token, paid, spam limit) database function karta hai, yahan sirf achhe errors.
export async function submitProof(_prev: ProofState, formData: FormData): Promise<ProofState> {
  const token = String(formData.get("token") ?? "");
  const method = String(formData.get("method") ?? "");
  const txnId = cleanTxnId(String(formData.get("txn_id") ?? ""));
  const proof = formData.get("proof");
  const file = proof instanceof File && proof.size > 0 ? proof : null;
  const values = { method, txn_id: txnId };

  if (!isToken(token)) return { error: DB_ERRORS.P0002 };

  const fieldErrors: ProofState["fieldErrors"] = {};
  if (!isPayMethod(method)) fieldErrors.method = "Choose how you paid. / ادائیگی کا طریقہ چنیں۔";
  if (txnId && !isValidTxnId(txnId))
    fieldErrors.txn_id = "Use only letters and numbers (4 to 40). / صرف حروف اور نمبر۔";
  if (file) {
    if (!PROOF_TYPES[file.type]) fieldErrors.proof = "Screenshot must be a PNG, JPG or WEBP image.";
    else if (file.size > PROOF_MAX_BYTES) fieldErrors.proof = "Screenshot must be under 5 MB.";
  }
  if (!txnId && !file && !fieldErrors.txn_id && !fieldErrors.proof)
    fieldErrors.txn_id = "Add the transaction ID or a screenshot. / ٹرانزیکشن آئی ڈی یا اسکرین شاٹ دیں۔";
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  const supabase = createPublicClient();

  // ---------- Screenshot private bucket mein ----------
  // Path "<token>/<random>.<ext>". Storage policy check karti hai ke token asli hai,
  // challan paid nahi, aur is folder mein 10 se kam files hain.
  let proofPath: string | null = null;
  if (file) {
    proofPath = `${token}/${crypto.randomUUID()}.${PROOF_TYPES[file.type]}`;
    const { error } = await supabase.storage
      .from("payment-proofs")
      .upload(proofPath, file, { contentType: file.type, upsert: false });
    if (error) {
      return {
        error: "Could not upload the screenshot. The link may be old, or too many files were sent.",
        values,
      };
    }
  }

  const { error } = await supabase.rpc("submit_payment_proof", {
    token,
    pay_method: method,
    txn: txnId || null,
    proof_path: proofPath,
  });

  if (error) {
    return { error: DB_ERRORS[error.code] ?? error.message, values };
  }

  revalidatePath(`/pay/${token}`);
  return { ok: true };
}
