import { createBrowserClient } from "@supabase/ssr";

// Browser (client components) ke andar Supabase use karne ke liye.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
