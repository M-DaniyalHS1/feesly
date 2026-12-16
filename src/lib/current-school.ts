import { createClient } from "@/lib/supabase/server";

// Login user kis school ka member hai? Har page / action yahi pehle poochta hai.
// Note: asli security database (RLS) mein hai. Yeh sirf sahi school_id lene ke liye hai.
export async function getCurrentSchool() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { supabase, member: null };

  const { data: member } = await supabase
    .from("school_members")
    .select("school_id, role")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  return {
    supabase,
    member: member as { school_id: string; role: "owner" | "staff" } | null,
  };
}
