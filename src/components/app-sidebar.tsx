"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CreditCard,
  DollarSign,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logout } from "@/app/login/actions";

export type SidebarSchool = {
  name: string;
  logoUrl: string | null;
  role: "owner" | "staff";
} | null;

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/payments", label: "Payments", icon: CreditCard, badge: true },
  { href: "/dashboard/challans", label: "Challans", icon: FileText },
  { href: "/dashboard/students", label: "Students", icon: Users },
  { href: "/dashboard/classes", label: "Classes", icon: GraduationCap },
  { href: "/dashboard/fees", label: "Fees", icon: DollarSign },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

// Left patti (sidebar). Desktop par hamesha dikhti hai; mobile par upar ☰ se khulti hai.
export function AppSidebar({
  school,
  toCheck,
  userLabel,
}: {
  school: SidebarSchool;
  toCheck: number;
  userLabel: string;
}) {
  const pathname = usePathname();
  // Menu kis page par khola tha. Naye page par jaate hi khud band ho jata hai.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (v: boolean) => setOpenOn(v ? pathname : null);

  // Esc dabane se band.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const panel = (
    <div className="flex h-full flex-col px-3.5 py-5 text-sidebar-foreground">
      <div className="flex items-center justify-between px-2.5 pb-5">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-[10px] bg-[var(--accent)] text-[15px] font-extrabold text-white transition-colors duration-700">
            F
          </span>
          <span className="text-lg font-bold tracking-tight text-white">Feesly</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="grid size-9 place-items-center rounded-lg text-sidebar-muted hover:bg-sidebar-accent lg:hidden"
          aria-label="Close menu"
        >
          <X className="size-5" />
        </button>
      </div>

      {school && (
        <div className="mb-5 flex items-center gap-2.5 rounded-xl bg-sidebar-accent px-3 py-2.5">
          {school.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={school.logoUrl} alt="" className="size-8 rounded-lg bg-white object-contain" />
          ) : (
            <span className="grid size-8 place-items-center rounded-lg bg-white/15 text-xs font-bold text-white">
              {initials(school.name)}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-white">{school.name}</p>
            <p className="text-xs text-sidebar-muted">{school.role === "owner" ? "Owner" : "Staff"}</p>
          </div>
        </div>
      )}

      <p className="px-3 py-1.5 text-xs text-sidebar-muted">Menu</p>
      <nav className="flex flex-col gap-0.5">
        {NAV.map(({ href, label, icon: Icon, badge }) => {
          const active = href === "/dashboard" ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-colors",
                active ? "bg-white font-bold text-sidebar" : "hover:bg-sidebar-accent hover:text-white",
              )}
            >
              <Icon className={cn("size-[18px]", active && "text-[var(--accent)]")} />
              {label}
              {badge && toCheck > 0 && (
                <span className="ml-auto rounded-full bg-waiting px-2 py-0.5 text-[11px] font-bold text-amber-950">
                  {toCheck}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-white/10 pt-3.5">
        <form action={logout} className="flex items-center gap-2.5 px-2.5 py-1.5">
          <span className="grid size-[34px] flex-none place-items-center rounded-full bg-white/90 text-[13px] font-bold text-sidebar">
            {initials(userLabel) || "U"}
          </span>
          <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-white">{userLabel}</p>
          <button
            type="submit"
            className="grid size-9 place-items-center rounded-lg text-sidebar-muted hover:bg-sidebar-accent hover:text-white"
            aria-label="Log out"
            title="Log out"
          >
            <LogOut className="size-[18px]" />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile: upar chhoti bar */}
      <div className="sticky top-0 z-30 flex items-center gap-3 bg-sidebar px-4 py-3 text-white lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="grid size-10 place-items-center rounded-[10px] border border-white/20"
          aria-label="Open menu"
          aria-expanded={open}
        >
          <Menu className="size-5" />
        </button>
        <span className="truncate font-semibold">{school?.name ?? "Feesly"}</span>
        {toCheck > 0 && (
          <Link
            href="/dashboard/payments"
            className="ml-auto rounded-full bg-waiting px-2.5 py-1 text-xs font-bold text-amber-950"
          >
            {toCheck} to check
          </Link>
        )}
      </div>

      {/* Desktop: hamesha khuli patti */}
      <aside className="sticky top-0 hidden h-screen w-62 flex-none bg-sidebar lg:block">{panel}</aside>

      {/* Mobile: khulne wala menu */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/45"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          />
          <aside className="absolute inset-y-0 left-0 w-64 max-w-[85vw] bg-sidebar">{panel}</aside>
        </div>
      )}
    </>
  );
}
