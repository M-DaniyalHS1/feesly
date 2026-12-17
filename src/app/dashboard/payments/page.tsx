import { Suspense } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CopyButton } from "@/components/copy-button";
import { getCurrentSchool } from "@/lib/current-school";
import { formatRupees, monthLabel } from "@/lib/fees";
import { METHOD_LABEL, formatDateTime, receiptLabel } from "@/lib/payments";
import { VerifyButtons } from "./verify-buttons";

const LIMIT = 100;

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function PaymentsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Payments</h1>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/challans" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Challans
          </Link>
          <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Back to dashboard
          </Link>
        </div>
      </header>

      {/* Login user ka data har request par alag hai, is liye Suspense ke andar. */}
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <PaymentList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

type Row = {
  id: string;
  amount: number;
  method: string;
  txn_id: string | null;
  proof_url: string | null;
  status: "submitted" | "verified" | "rejected";
  receipt_no: number | null;
  reject_reason: string | null;
  verified_at: string | null;
  created_at: string;
  fee_invoices: {
    month: string;
    amount: number;
    public_token: string;
    students: { id: string; name: string; roll_no: string | null; class_id: string };
  };
};

async function PaymentList({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const tab = sp.tab === "checked" ? "checked" : "todo";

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

  let query = supabase
    .from("payments")
    .select(
      "id, amount, method, txn_id, proof_url, status, receipt_no, reject_reason, verified_at, created_at, " +
        "fee_invoices!inner(month, amount, public_token, students!inner(id, name, roll_no, class_id))",
    )
    .eq("school_id", member.school_id);
  // "Check karni hain": purani pehle (jo pehle aaya woh pehle check ho).
  // "Checked": nayi pehle.
  query =
    tab === "todo"
      ? query.eq("status", "submitted").order("created_at", { ascending: true })
      : query.in("status", ["verified", "rejected"]).order("verified_at", { ascending: false });

  const [{ data, error }, { data: classes }, { count: todoCount }] = await Promise.all([
    query.limit(LIMIT).returns<Row[]>(),
    supabase.from("classes").select("id, name").eq("school_id", member.school_id),
    supabase
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("school_id", member.school_id)
      .eq("status", "submitted"),
  ]);
  if (error) return <p className="text-sm text-destructive">Could not load payments: {error.message}</p>;

  const rows = data ?? [];
  const className = new Map((classes ?? []).map((c) => [c.id, c.name]));

  // Screenshots private bucket mein hain: 1 ghante wale signed links.
  const paths = rows.map((r) => r.proof_url).filter((p): p is string => Boolean(p));
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data: urls } = await supabase.storage.from("payment-proofs").createSignedUrls(paths, 60 * 60);
    for (const u of urls ?? []) if (u.path && u.signedUrl) signed.set(u.path, u.signedUrl);
  }

  return (
    <div className="flex flex-col gap-4">
      <nav className="flex gap-2" aria-label="Payment lists">
        <Link
          href="/dashboard/payments"
          className={buttonVariants({ variant: tab === "todo" ? "default" : "outline", size: "sm" })}
        >
          To check ({todoCount ?? 0})
        </Link>
        <Link
          href="/dashboard/payments?tab=checked"
          className={buttonVariants({ variant: tab === "checked" ? "default" : "outline", size: "sm" })}
        >
          Checked
        </Link>
      </nav>

      {tab === "todo" && (
        <p className="text-sm text-muted-foreground">
          Open your bank / JazzCash / Easypaisa app and match the amount and transaction ID before you approve.
        </p>
      )}

      {rows.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            {tab === "todo"
              ? "Nothing to check. When a parent sends payment details, it shows up here."
              : "No checked payments yet."}
          </CardContent>
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => {
            const inv = r.fee_invoices;
            const st = inv.students;
            const proof = r.proof_url ? signed.get(r.proof_url) : undefined;
            return (
              <li key={r.id}>
                <Card>
                  <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-start">
                    {/* Screenshot */}
                    {r.proof_url && (
                      <div className="shrink-0">
                        {proof ? (
                          <a href={proof} target="_blank" rel="noopener noreferrer" title="Open full screenshot">
                            {/* Signed URL har baar badalta hai, is liye next/image nahi. */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={proof}
                              alt={`Payment screenshot from ${st.name}'s parent`}
                              className="h-40 w-32 rounded-md border border-border object-cover"
                            />
                          </a>
                        ) : (
                          <p className="w-32 text-xs text-muted-foreground">Screenshot could not load.</p>
                        )}
                      </div>
                    )}

                    {/* Detail */}
                    <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <Link href={`/dashboard/students/${st.id}`} className="text-base font-semibold hover:underline">
                          {st.name}
                        </Link>
                        <span className="text-lg font-bold">{formatRupees(r.amount)}</span>
                      </div>
                      <p className="text-muted-foreground">
                        {[
                          `Class ${className.get(st.class_id) ?? "-"}`,
                          st.roll_no && `Roll ${st.roll_no}`,
                          monthLabel(inv.month.slice(0, 7)),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <p>
                        {METHOD_LABEL[r.method] ?? r.method}
                        {r.method === "cash" ? (
                          " · Received at school"
                        ) : r.txn_id ? (
                          <>
                            {" · Txn ID "}
                            <span className="font-mono font-medium">{r.txn_id}</span>
                          </>
                        ) : (
                          " · No transaction ID (screenshot only)"
                        )}
                      </p>
                      {r.amount !== inv.amount && (
                        <p className="text-amber-700">Challan amount is now {formatRupees(inv.amount)}.</p>
                      )}
                      {r.method !== "cash" && (
                        <p className="text-xs text-muted-foreground">Sent {formatDateTime(r.created_at)}</p>
                      )}

                      {r.status === "verified" && r.receipt_no !== null && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                            {r.method === "cash" ? "Cash received" : "Approved"} · {receiptLabel(r.receipt_no)}
                          </span>
                          <span className="text-xs text-muted-foreground">{formatDateTime(r.verified_at)}</span>
                          <Link
                            href={`/pay/${inv.public_token}/receipt`}
                            target="_blank"
                            className={buttonVariants({ variant: "outline", size: "sm" })}
                          >
                            View receipt
                          </Link>
                          <CopyButton path={`/pay/${inv.public_token}/receipt`} label="Copy receipt link" />
                        </div>
                      )}
                      {r.status === "rejected" && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">Rejected</span>
                          <span className="text-xs text-muted-foreground">
                            {r.reject_reason ?? "No reason given"} · {formatDateTime(r.verified_at)}
                          </span>
                        </div>
                      )}
                    </div>

                    {r.status === "submitted" && (
                      <div className="sm:w-64">
                        <VerifyButtons paymentId={r.id} />
                      </div>
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      {rows.length === LIMIT && (
        <p className="text-xs text-muted-foreground">Showing the first {LIMIT}. Check these, then refresh for more.</p>
      )}
    </div>
  );
}
