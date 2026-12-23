import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { PageHeader, PageShell } from "@/components/page-header";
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
import { GenerateForm } from "./generate-form";
import { CashButton } from "./cash-button";
import { SendLink } from "./send-link";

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
    <PageShell theme="challans" className="max-w-6xl">
      <PageHeader title="Challans" description="Make this month's challans and send fee links to parents." />

      {/* Login user ka data aur URL filters har request par alag hain, is liye Suspense ke andar. */}
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <ChallanList searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

function one(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

async function ChallanList({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  await io(); // currentMonth() aaj ki date parhta hai: sirf asli request par chale
  const month = readMonth(one(sp.month)) ?? currentMonth();
  const classId = UUID.test(one(sp.class)) ? one(sp.class) : "";
  const status = Object.keys(STATUS_LABEL).includes(one(sp.status)) ? one(sp.status) : "";
  // "Link not sent": unpaid challans jinka link abhi parent ko nahi bheja.
  const notSent = one(sp.link) === "not_sent";
  // Bhejne ke saath yeh list chhoti hoti jati hai, is liye hamesha page 1 se (page 2 par jane se log chhoot jate).
  const page = notSent ? 1 : Math.max(1, Number.parseInt(one(sp.page), 10) || 1);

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
    .select("id, amount, due_date, status, public_token, link_sent_at, students!inner(id, name, roll_no, class_id, parent_phone)", { count: "exact" })
    .eq("school_id", member.school_id)
    .eq("month", monthToDate(month));
  if (status) query = query.eq("status", status);
  if (classId) query = query.eq("students.class_id", classId);

  if (notSent) query = query.eq("status", "unpaid").is("link_sent_at", null);

  const from = (page - 1) * PAGE_SIZE;
  const [{ data: classes }, { data: summary }, { data: invoices, count, error }, { data: school }, { count: notSentCount }] = await Promise.all([
    supabase.from("classes").select("id, name").eq("school_id", member.school_id).order("name"),
    supabase
      .rpc("invoice_month_summary", { sid: member.school_id, for_month: monthToDate(month) })
      .single<{ total_count: number; total_amount: number; paid_count: number; paid_amount: number }>(),
    query.order("students(name)").order("id").range(from, from + PAGE_SIZE - 1),
    supabase.from("schools").select("name").eq("id", member.school_id).single(),
    supabase
      .from("fee_invoices")
      .select("id", { count: "exact", head: true })
      .eq("school_id", member.school_id)
      .eq("month", monthToDate(month))
      .eq("status", "unpaid")
      .is("link_sent_at", null),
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
      if (notSent) params.set("link", "not_sent");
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

      {!notSent && !!notSentCount && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <p className="font-semibold">
              {notSentCount} {notSentCount === 1 ? "parent has" : "parents have"} not been sent a fee link
            </p>
            <p className="text-sm text-muted-foreground">
              WhatsApp or SMS opens with the message already written. You only press Send.
            </p>
          </div>
          <Link href={`/dashboard/challans?month=${month}&link=not_sent`} className={buttonVariants({ size: "sm" })}>
            Send fee links
          </Link>
        </Card>
      )}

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
        <select name="link" defaultValue={notSent ? "not_sent" : ""} aria-label="Fee link" className={selectClass}>
          <option value="">All links</option>
          <option value="not_sent">Link not sent</option>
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
                : notSent && !status && !classId
                  ? `All fee links for ${monthName} have been sent.`
                  : "No challans match this filter."}
            </p>
          ) : (
            <table className="block w-full text-sm lg:table">
              {/* Phone par har challan ek chhota card hai, taake Send buttons samne hon. */}
              <thead className="hidden border-b border-border text-left text-muted-foreground lg:table-header-group">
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
              <tbody className="block lg:table-row-group">
                {invoices.map((inv) => {
                  const st = inv.students as unknown as {
                    id: string;
                    name: string;
                    roll_no: string | null;
                    class_id: string;
                    parent_phone: string | null;
                  };
                  return (
                    <tr
                      key={inv.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border p-4 last:border-0 lg:table-row lg:p-0"
                    >
                      <td className="min-w-0 flex-1 lg:px-4 lg:py-3">
                        <Link href={`/dashboard/students/${st.id}`} className="font-medium hover:underline">
                          {st.name}
                        </Link>
                        <span className="block text-xs text-muted-foreground lg:hidden">
                          {[className.get(st.class_id), st.roll_no && `Roll ${st.roll_no}`, `Due ${formatDate(inv.due_date)}`]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      </td>
                      <td className="hidden px-4 py-3 whitespace-nowrap lg:table-cell">{className.get(st.class_id) ?? "-"}</td>
                      <td className="hidden px-4 py-3 lg:table-cell">{st.roll_no ?? "-"}</td>
                      <td className="font-semibold whitespace-nowrap lg:px-4 lg:py-3 lg:text-right lg:font-normal">{formatRupees(inv.amount)}</td>
                      <td className="hidden px-4 py-3 lg:table-cell">{formatDate(inv.due_date)}</td>
                      <td className="lg:px-4 lg:py-3">
                        {inv.status === "pending_verification" ? (
                          <Link href="/dashboard/payments" title="Check this payment">
                            <StatusBadge status={inv.status} />
                          </Link>
                        ) : (
                          <StatusBadge status={inv.status} />
                        )}
                      </td>
                      <td className="w-full lg:w-auto lg:px-4 lg:py-3">
                        {/* Parent yeh link kholta hai (login nahi). */}
                        <SendLink
                          key={`${inv.status}-${inv.link_sent_at}`}
                          invoiceId={inv.id}
                          studentId={st.id}
                          token={inv.public_token}
                          status={inv.status}
                          phone={st.parent_phone}
                          sentAt={inv.link_sent_at}
                          message={{
                            studentName: st.name,
                            className: className.get(st.class_id) ?? null,
                            schoolName: school?.name ?? "",
                            monthName,
                            amount: inv.amount,
                            dueDate: inv.due_date,
                          }}
                        />
                      </td>
                      <td className="lg:px-4 lg:py-3">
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

      {notSent && total > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">Showing the first {PAGE_SIZE}. Send these, then load the next ones.</span>
          {/* Sada <a>: poora page dobara load ho taake bheje hue nikal jayen. */}
          <a href={link({})} className={buttonVariants({ variant: "outline", size: "sm" })}>
            Load next
          </a>
        </div>
      )}

      {!notSent && lastPage > 1 && (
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
  return <span className={`rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${color}`}>{STATUS_LABEL[status] ?? status}</span>;
}

const selectClass =
  "flex h-10 rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
