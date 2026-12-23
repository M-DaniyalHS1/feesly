import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

// Server components, server actions aur route handlers ke andar Supabase use karne ke liye.
// Har request par naya client banayein, isay global variable mein na rakhein.
export async function createClient() {
  const cookieStore = await cookies();
  // Supabase login check ke andar Date.now() chalta hai. io() Next.js ko batata hai
  // ke aage ka code sirf asli request par chale, warna har page par error aata hai.
  await io();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server component se cookie set nahi ho sakti. Koi baat nahi:
            // proxy.ts har request par session refresh kar deta hai.
          }
        },
      },
    },
  );
}
