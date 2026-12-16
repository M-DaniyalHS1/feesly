import { Suspense } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import type { SchoolRow } from "@/lib/school-profile";
import { SettingsForm } from "./settings-form";

export default function SettingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">School settings</h1>
        <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Back to dashboard
        </Link>
      </header>

      {/* Login user ka data har request par alag hai, is liye Suspense ke andar load hota hai. */}
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <SchoolSettings />
      </Suspense>
    </main>
  );
}

async function SchoolSettings() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;

  // RLS ki wajah se yahan sirf user ka apna school aata hai.
  const { data: member } = await supabase
    .from("school_members")
    .select(
      "role, schools (name, phone, address, logo_url, account_title, raast_id, jazzcash_number, easypaisa_number)",
    )
    .eq("user_id", userId ?? "")
    .limit(1)
    .maybeSingle();

  const school = member?.schools as unknown as SchoolRow | null;

  if (!member || !school) {
    return (
      <p className="text-muted-foreground">
        You have not added a school yet.{" "}
        <Link href="/dashboard" className="text-primary underline">
          Add it on the dashboard
        </Link>
        .
      </p>
    );
  }

  return <SettingsForm school={school} canEdit={member.role === "owner"} />;
}
