import { createClient } from "@supabase/supabase-js";

// Parent ke /pay page ke liye: bina login (anon) client, koi cookie nahi.
// Staff bhi link khole to yahi anon rights milte hain, is liye page sab ke
// liye ek jaisa hai. Data sirf woh functions dete hain jo anon chala sakta hai
// (get_invoice_by_token, submit_payment_proof). Server par hi use karein.
export function createPublicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
}
