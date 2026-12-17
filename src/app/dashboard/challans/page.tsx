import { Suspense } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentSchool } from "@/lib/current-school";
import {
  addMonths,
  currentMonth,
  defaultDueDate,
  formatDate,
  formatRupees,
  monthLabel,
  monthToDate,
  readMonth,
} from "@/lib/fees";
import { CopyButton } from "@/components/copy-button";
import { GenerateForm } from "./generate-form";
import { CashButton } from "./cash-button";

const PAGE_SIZE = 50;
const UUID = /^[0-9a-f-]{36}$/i;

const STATUS_LABEL: Record<string, string> = {
  unpaid: "Unpaid",
  pending_verification: "Waiting for check",
  paid: "Paid",
};

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function ChallansPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Challans</h1>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/payments" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Payments
          </Link>
          <Link href="/dashboard/fees" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Fee setup
          </Link>
          <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Back to dashboard
          </Link>
        </div>
      </header>

      {/* Login user ka data aur URL filters har request par alag hain, is liye Suspense ke andar. */}
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <ChallanList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function one(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

async function ChallanList({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const month = readMonth(one(sp.month)) ?? currentMonth();
  const classId = UUID.test(one(sp.class)) ? one(sp.class) : "";
  const status = Object.keys(STATUS_LABEL).includes(one(sp.status)) ? one(sp.status) : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);

  const { supabase, member } = await getCurrentSchool();
  if (!member) {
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

  // ---------- Challans query (filters ke saath) ----------
  // students!inner: class filter student ki class par lagta hai.
  let query = supabase
    .from("fee_invoices")
    .select("id, amount, due_date, status, public_token, students!inner(id, name, roll_no, class_id)", { count: "exact" })
    .eq("school_id", member.school_id)
    .eq("month", monthToDate(month));
  if (status) query = query.eq("status", status);
  if (classId) query = query.eq("students.class_id", classId);

  const from = (page - 1) * PAGE_SIZE;
  const [{ data: classes }, { data: summary }, { data: invoices, count, error }] = await Promise.all([
    supabase.from("classes").select("id, name").eq("school_id", member.school_id).order("name"),
    supabase
      .rpc("invoice_month_summary", { sid: member.school_id, for_month: monthToDate(month) })
      .single<{ total_count: number; total_amount: number; paid_count: number; paid_amount: number }>(),
    query.order("students(name)").order("id").range(from, from + PAGE_SIZE - 1),
  ]);

  if (error) return <p className="text-sm text-destructive">Could not load challans: {error.message}</p>;

  const className = new Map((classes ?? []).map((c) => [c.id, c.name]));
  const total = count ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const monthName = monthLabel(month);
  const s = summary ?? { total_count: 0, total_amount: 0, paid_count: 0, paid_amount: 0 };

  // Links mein baqi filters wese hi rakho.
  const link = (changes: { month?: string; page?: number }) => {
    const params = new URLSearchParams();
    params.set("month", changes.month ?? month);
    if (!changes.month) {
      if (classId) params.set("class", classId);
      if (status) params.set("status", status);
      if (changes.page && changes.page > 1) params.set("page", String(changes.page));
    }
    return `/dashboard/challans?${params}`;
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Mahina badalna */}
      <div className="flex items-center justify-between gap-2">
        <Link href={link({ month: addMonths(month, -1) })} className={buttonVariants({ variant: "outline", size: "sm" })}>
          Previous month
        </Link>
        <p className="text-lg font-semibold">{monthName}</p>
        <Link href={link({ month: addMonths(month, 1) })} className={buttonVariants({ variant: "outline", size: "sm" })}>
          Next month
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total challans" value={formatRupees(Number(s.total_amount))} note={`${s.total_count} students`} />
        <Stat label="Paid" value={formatRupees(Number(s.paid_amount))} note={`${s.paid_count} students`} />
        <Stat
          label="Not paid yet"
          value={formatRupees(Number(s.total_amount) - Number(s.paid_amount))}
          note={`${s.total_count - s.paid_count} students`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create challans</CardTitle>
          <CardDescription>
            Uses the fees from{" "}
            <Link href="/dashboard/fees" className="text-primary underline">
              Fee setup
            </Link>
            . Students with fee Rs 0 get no challan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <GenerateForm month={month} monthName={monthName} defaultDue={defaultDueDate(month)} />
        </CardContent>
      </Card>

      {/* Simple GET form: filters URL mein aate hain, is liye refresh par wahi list. */}
      <form className="flex flex-wrap gap-2" action="/dashboard/challans">
        <input type="hidden" name="month" value={month} />
        <select name="class" defaultValue={classId} aria-label="Class" className={selectClass}>
          <option value="">All classes</option>
          {(classes ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={status} aria-label="Status" className={selectClass}>
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <Button type="submit" variant="outline">
          Filter
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">
        {total} {total === 1 ? "challan" : "challans"}
      </p>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          {!invoices?.length ? (
            <p className="p-6 text-sm text-muted-foreground">
              {s.total_count === 0
                ? `No challans for ${monthName} yet. Use the button above to create them.`
                : "No challans match this filter."}
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Student</th>
                  <th className="px-4 py-3 font-medium">Class</th>
                  <th className="px-4 py-3 font-medium">Roll no</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Due date</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Parent link</th>
                  <th className="px-4 py-3 font-medium">Cash</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const st = inv.students as unknown as {
                    id: string;
                    name: string;
                    roll_no: string | null;
                    class_id: string;
                  };
                  return (
                    <tr key={inv.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/students/${st.id}`} className="font-medium hover:underline">
                          {st.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{className.get(st.class_id) ?? "-"}</td>
                      <td className="px-4 py-3">{st.roll_no ?? "-"}</td>
                      <td className="px-4 py-3 text-right">{formatRupees(inv.amount)}</td>
                      <td className="px-4 py-3">{formatDate(inv.due_date)}</td>
                      <td className="px-4 py-3">
                        {inv.status === "pending_verification" ? (
                          <Link href="/dashboard/payments" title="Check this payment">
                            <StatusBadge status={inv.status} />
                          </Link>
                        ) : (
                          <StatusBadge status={inv.status} />
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {/* Parent yeh link kholta hai (login nahi). SMS / WhatsApp mein bhejein. */}
                        {inv.status === "paid" ? (
                          <CopyButton path={`/pay/${inv.public_token}/receipt`} label="Copy receipt" />
                        ) : (
                          <CopyButton path={`/pay/${inv.public_token}`} label="Copy link" />
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {/* Parent school mein cash de to yahan se paid karein. */}
                        {inv.status !== "paid" && (
                          <CashButton invoiceId={inv.id} amount={inv.amount} token={inv.public_token} />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {lastPage > 1 && (
        <div className="flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link href={link({ page: page - 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted-foreground">
            Page {page} of {lastPage}
          </span>
          {page < lastPage ? (
            <Link href={link({ page: page + 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Next
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl">{value}</CardTitle>
        <p className="text-xs text-muted-foreground">{note}</p>
      </CardHeader>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  const color =
    status === "paid"
      ? "bg-green-100 text-green-800"
      : status === "pending_verification"
        ? "bg-amber-100 text-amber-800"
        : "bg-muted text-muted-foreground";
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${color}`}>{STATUS_LABEL[status] ?? status}</span>;
}

const selectClass =
  "flex h-10 rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
