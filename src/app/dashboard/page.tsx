import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { Banknote, Check, ChevronLeft, ChevronRight, Clock, Smartphone } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, PageShell } from "@/components/page-header";
import { getCurrentSchool } from "@/lib/current-school";
import { addMonths, currentMonth, formatRupees, monthLabel, monthToDate, readMonth } from "@/lib/fees";
import { METHOD_LABEL } from "@/lib/payments";
import { cn } from "@/lib/utils";
import { createSchool } from "./actions";
import { DefaulterList, type Defaulter } from "./defaulter-list";
import { Avatar } from "@/components/avatar";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <PageShell theme="dashboard" className="max-w-7xl">
      {/* Login user ka data har request par alag hai, is liye Suspense ke andar load hota hai. */}
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <Overview searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

// dashboard_months() ka ek row.
type MonthRow = {
  month: string;
  total_count: number;
  total_amount: number;
  online_count: number;
  online_amount: number;
  cash_count: number;
  cash_amount: number;
  waiting_count: number;
  waiting_amount: number;
  unpaid_count: number;
  unpaid_amount: number;
};

type ToCheckRow = {
  id: string;
  amount: number;
  method: string;
  created_at: string;
  fee_invoices: { students: { name: string; class_id: string } };
};

async function Overview({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.month) ? sp.month[0] : sp.month;
  await io(); // currentMonth() aaj ki date parhta hai: sirf asli request par chale
  const thisMonth = currentMonth();
  const month = readMonth(raw) ?? thisMonth;

  const { supabase, member } = await getCurrentSchool();
  if (!member) {
    return (
      <>
        <PageHeader title="Dashboard" description="Start by adding your school." />
        <CreateSchoolCard />
      </>
    );
  }
  const sid = member.school_id;

  const [monthsRes, defaultersRes, toCheckRes, classesRes] = await Promise.all([
    supabase.rpc("dashboard_months", { sid, for_month: monthToDate(month), n: 6 }),
    supabase.rpc("dashboard_defaulters", { sid, for_month: monthToDate(month) }),
    supabase
      .from("payments")
      .select("id, amount, method, created_at, fee_invoices!inner(students!inner(name, class_id))", {
        count: "exact",
      })
      .eq("school_id", sid)
      .eq("status", "submitted")
      .order("created_at", { ascending: true })
      .limit(4),
    supabase.from("classes").select("id, name").eq("school_id", sid),
  ]);

  const error = monthsRes.error ?? defaultersRes.error ?? toCheckRes.error;
  if (error) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <p className="text-destructive">Could not load the dashboard: {error.message}</p>
      </>
    );
  }

  const months = ((monthsRes.data ?? []) as MonthRow[]).map((m) => ({
    ...m,
    // bigint JSON mein string bhi aa sakta hai
    total_amount: Number(m.total_amount),
    online_amount: Number(m.online_amount),
    cash_amount: Number(m.cash_amount),
    waiting_amount: Number(m.waiting_amount),
    unpaid_amount: Number(m.unpaid_amount),
  }));
  const now = months[months.length - 1];
  const prev = months.length > 1 ? months[months.length - 2] : null;
  const defaulters = ((defaultersRes.data ?? []) as Defaulter[]).map((d) => ({ ...d, amount_due: Number(d.amount_due) }));
  const toCheck = (toCheckRes.data ?? []) as unknown as ToCheckRow[];
  const toCheckCount = toCheckRes.count ?? 0;
  const classNames = new Map((classesRes.data ?? []).map((c) => [c.id as string, c.name as string]));

  const collected = now.online_amount + now.cash_amount;
  const pct = now.total_amount ? Math.round((collected / now.total_amount) * 100) : 0;
  const label = monthLabel(month);

  return (
    <>
      <PageHeader title="Dashboard" description={`${label} ki fee ka hisaab`}>
        <MonthSwitcher month={month} thisMonth={thisMonth} />
      </PageHeader>

      {now.total_count === 0 ? (
        <Card className="p-6">
          <p className="font-semibold">No challans for {label} yet.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Make this month&apos;s challans first. Then you will see who paid and who did not.
          </p>
          <Link href={`/dashboard/challans?month=${month}`} className={cn(buttonVariants({ size: "sm" }), "mt-4")}>
            Make challans
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <Kpi
            label="Collected"
            icon={<Check className="size-[18px]" />}
            iconClass="bg-teal-50 text-primary"
            value={formatRupees(collected)}
          >
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-[13px] text-muted-foreground">
              {pct}% of {formatRupees(now.total_amount)}
            </p>
          </Kpi>
          <Kpi
            label="Online"
            icon={<Smartphone className="size-[18px]" />}
            iconClass="bg-teal-50 text-online"
            value={formatRupees(now.online_amount)}
          >
            <Change now={now.online_amount} before={prev?.online_amount} prevLabel={prev && monthLabel(prev.month.slice(0, 7))} />
          </Kpi>
          <Kpi
            label="Cash"
            icon={<Banknote className="size-[18px]" />}
            iconClass="bg-indigo-50 text-cash"
            value={formatRupees(now.cash_amount)}
          >
            <Change now={now.cash_amount} before={prev?.cash_amount} prevLabel={prev && monthLabel(prev.month.slice(0, 7))} />
          </Kpi>
          <Kpi
            label="Pending"
            icon={<Clock className="size-[18px]" />}
            iconClass="bg-red-50 text-due"
            value={formatRupees(now.unpaid_amount + now.waiting_amount)}
          >
            <p className="mt-2 text-[13px] text-muted-foreground">
              {now.unpaid_count} not paid
              {now.waiting_count > 0 && `, ${now.waiting_count} to check`}
            </p>
          </Kpi>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="flex flex-col p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">Fee collection, last 6 months</h2>
            <div className="flex gap-3.5 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <i className="size-2.5 rounded-[3px] bg-online" />
                Online
              </span>
              <span className="flex items-center gap-1.5">
                <i className="size-2.5 rounded-[3px] bg-cash" />
                Cash
              </span>
            </div>
          </div>
          <MonthsChart months={months} current={month} />
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold">
              Payments to check
              {toCheckCount > 0 && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                  {toCheckCount}
                </span>
              )}
            </h2>
            <Link href="/dashboard/payments" className="text-[13px] font-semibold text-primary hover:underline">
              View all
            </Link>
          </div>
          {toCheck.length === 0 ? (
            <p className="mt-6 text-sm text-muted-foreground">
              Nothing to check. New online payments from parents will show here.
            </p>
          ) : (
            <ul className="mt-2">
              {toCheck.map((p) => {
                const st = p.fee_invoices.students;
                return (
                  <li key={p.id} className="flex items-center gap-3 border-t border-border py-3 first:border-t-0">
                    <Avatar name={st.name} className="bg-amber-50 text-amber-700" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{st.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {classNames.get(st.class_id) ?? "No class"}, {METHOD_LABEL[p.method] ?? p.method}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold">{formatRupees(p.amount)}</p>
                      <Link
                        href="/dashboard/payments"
                        className="mt-1 inline-block rounded-md bg-primary px-2.5 py-1 text-xs font-bold text-white hover:bg-primary/90"
                      >
                        Check
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {now.total_count > 0 && <DefaulterList rows={defaulters} month={month} />}
    </>
  );
}

function MonthSwitcher({ month, thisMonth }: { month: string; thisMonth: string }) {
  const next = addMonths(month, 1);
  const canNext = next <= thisMonth;
  const btn = "grid size-9 place-items-center rounded-[10px] border border-border bg-white hover:bg-muted";
  return (
    <div className="flex items-center gap-2">
      <Link href={`/dashboard?month=${addMonths(month, -1)}`} className={btn} aria-label="Previous month">
        <ChevronLeft className="size-4" />
      </Link>
      <span className="min-w-36 rounded-[10px] border border-border bg-white px-3 py-2 text-center text-sm font-semibold">
        {monthLabel(month)}
      </span>
      {canNext ? (
        <Link href={`/dashboard?month=${next}`} className={btn} aria-label="Next month">
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span className={cn(btn, "pointer-events-none opacity-40")} aria-hidden>
          <ChevronRight className="size-4" />
        </span>
      )}
    </div>
  );
}

function Kpi({
  label,
  icon,
  iconClass,
  value,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  iconClass: string;
  value: string;
  children?: React.ReactNode;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between text-sm font-medium text-muted-foreground">
        {label}
        <span className={cn("grid size-9 place-items-center rounded-[10px]", iconClass)}>{icon}</span>
      </div>
      <p className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">{value}</p>
      {children}
    </Card>
  );
}

// Pichle mahine ke muqable mein kitna kam / zyada.
function Change({ now, before, prevLabel }: { now: number; before?: number; prevLabel: string | null }) {
  if (!before || !prevLabel) return <p className="mt-2 text-[13px] text-muted-foreground">No data for last month</p>;
  const change = Math.round(((now - before) / before) * 100);
  const up = change >= 0;
  return (
    <p className="mt-2 text-[13px] text-muted-foreground">
      <span className={cn("font-semibold", up ? "text-emerald-600" : "text-due")}>
        {up ? "↑" : "↓"} {Math.abs(change)}%
      </span>{" "}
      vs {prevLabel.split(" ")[0]}
    </p>
  );
}

// Lakh mein chhota label: 450000 -> "4.5L", 80000 -> "80K".
function shortRs(n: number) {
  if (n >= 100000) return `${+(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `${+(n / 1000).toFixed(0)}K`;
  return String(n);
}

// Saaf scale: 0 se upar tak 4 barabar hisse.
function niceMax(n: number) {
  if (n <= 0) return 1000;
  const step = n / 4;
  const mag = 10 ** Math.floor(Math.log10(step));
  const nice = [1, 1.5, 2, 2.5, 3, 5, 10].map((x) => x * mag).find((x) => x >= step) ?? 10 * mag;
  return nice * 4;
}

function MonthsChart({ months, current }: { months: MonthRow[]; current: string }) {
  const max = niceMax(Math.max(...months.map((m) => m.online_amount + m.cash_amount)));
  const ticks = [4, 3, 2, 1, 0].map((i) => (max / 4) * i);
  return (
    <div className="mt-4 grid min-h-56 flex-1 grid-cols-[40px_1fr]">
      <div className="flex flex-col justify-between pr-2 pb-6 text-right text-[11px] text-muted-foreground">
        {ticks.map((t) => (
          <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
            {shortRs(t)}
          </span>
        ))}
      </div>
      <div className="relative">
        <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
          {ticks.map((t) => (
            <i key={t} className="border-t border-dashed border-slate-200" />
          ))}
        </div>
        <div className="absolute inset-0 grid grid-cols-6">
          {months.map((m) => {
            const key = m.month.slice(0, 7);
            const isNow = key === current;
            const collected = m.online_amount + m.cash_amount;
            const pct = m.total_amount ? Math.round((collected / m.total_amount) * 100) : 0;
            const short = monthLabel(key).slice(0, 3);
            return (
              <div key={key} className="group relative flex flex-col items-center justify-end">
                <div className="flex w-full flex-1 items-end justify-center pb-0">
                  <div
                    className="flex h-full w-[38%] max-w-10 flex-col-reverse gap-0.5"
                    tabIndex={0}
                    aria-label={`${monthLabel(key)}: online ${formatRupees(m.online_amount)}, cash ${formatRupees(m.cash_amount)}, ${pct}% collected`}
                  >
                    <div
                      className="rounded-b-[2px] bg-online"
                      style={{ height: `${(m.online_amount / max) * 100}%` }}
                    />
                    <div
                      className="rounded-t-[4px] bg-cash"
                      style={{ height: `${(m.cash_amount / max) * 100}%` }}
                    />
                  </div>
                </div>
                <span className={cn("h-6 text-xs leading-6 text-muted-foreground", isNow && "font-bold text-foreground")}>
                  {short}
                </span>
                {/* Hover / focus par detail */}
                <div className="pointer-events-none absolute bottom-8 left-1/2 z-10 hidden -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-2 text-xs leading-5 whitespace-nowrap text-white group-focus-within:block group-hover:block">
                  <p className="font-bold">{monthLabel(key)}</p>
                  <p>Online {formatRupees(m.online_amount)}</p>
                  <p>Cash {formatRupees(m.cash_amount)}</p>
                  <p>{m.total_count ? `${pct}% collected` : "No challans"}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function CreateSchoolCard() {
  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle>Add your school</CardTitle>
        <CardDescription>You will be the owner. You can add staff later.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={createSchool} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">School name</Label>
            <Input id="name" name="name" placeholder="e.g. Al-Noor Public School" required />
          </div>
          <Button type="submit">Create school</Button>
        </form>
      </CardContent>
    </Card>
  );
}
