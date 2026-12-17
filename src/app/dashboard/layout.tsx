import { Suspense } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { createClient } from "@/lib/supabase/server";

// Har /dashboard page par left patti (sidebar). Page ka apna content "children" hai.
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="min-h-screen flex-1 bg-page lg:flex">
      {/* Login user ka data har request par alag hai, is liye Suspense ke andar. */}
      <Suspense fallback={<SidebarSkeleton />}>
        <Sidebar />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

async function Sidebar() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  const email = (claims?.claims?.email as string | undefined) ?? "";

  let school = null;
  let toCheck = 0;
  if (userId) {
    const { data: member } = await supabase
      .from("school_members")
      .select("role, schools(name, logo_url)")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();
    const s = member?.schools as unknown as { name: string; logo_url: string | null } | null;
    if (member && s) {
      school = { name: s.name, logoUrl: s.logo_url, role: member.role as "owner" | "staff" };
      // Kitni online payments staff ke check ke liye ruki hain.
      const { count } = await supabase
        .from("payments")
        .select("id", { count: "exact", head: true })
        .eq("status", "submitted");
      toCheck = count ?? 0;
    }
  }

  return <AppSidebar school={school} toCheck={toCheck} userLabel={email.split("@")[0] || "Account"} />;
}

// Load hote waqt khaali patti, taake page idhar udhar na hile.
function SidebarSkeleton() {
  return (
    <>
      <div className="h-[65px] border-b border-border bg-white lg:hidden" />
      <aside className="sticky top-0 hidden h-screen w-62 flex-none bg-sidebar lg:block" />
    </>
  );
}
