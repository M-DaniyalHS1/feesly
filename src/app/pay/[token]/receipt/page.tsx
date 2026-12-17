import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/copy-button";
import { PrintButton } from "@/components/print-button";
import { Card, CardContent } from "@/components/ui/card";
import { formatRupees, monthLabel } from "@/lib/fees";
import { METHOD_LABEL, formatDateTime, isToken, receiptLabel, type PublicReceipt } from "@/lib/payments";
import { createPublicClient } from "@/lib/supabase/public";

// Yeh page Google mein na aaye (link mein token hai).
export const metadata: Metadata = {
  title: "Fee receipt",
  robots: { index: false, follow: false },
};

type Params = Promise<{ token: string }>;

export default function ReceiptPage({ params }: { params: Params }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 py-6 print:max-w-none print:p-0">
      <Suspense fallback={<p className="text-muted-foreground">Loading... / لوڈ ہو رہا ہے</p>}>
        <ReceiptContent params={params} />
      </Suspense>
    </main>
  );
}

function Ur({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span lang="ur" dir="rtl" className={`block text-right ${className}`}>
      {children}
    </span>
  );
}

async function ReceiptContent({ params }: { params: Params }) {
  const { token } = await params;

  let r: PublicReceipt | null = null;
  if (isToken(token)) {
    const { data } = await createPublicClient()
      .rpc("get_receipt_by_token", { token })
      .maybeSingle<PublicReceipt>();
    r = data;
  }

  if (!r) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-2 pt-6">
          <p className="font-semibold">No receipt yet.</p>
          <p className="text-sm text-muted-foreground">
            The receipt shows here after the school confirms the payment.
          </p>
          <Ur className="text-sm text-muted-foreground">اسکول کی تصدیق کے بعد رسید یہاں نظر آئے گی۔</Ur>
          {isToken(token) && (
            <Link href={`/pay/${token}`} className="text-sm text-primary underline">
              Back to fee page
            </Link>
          )}
        </CardContent>
      </Card>
    );
  }

  const rows: [string, string][] = [
    ["Student / طالب علم", r.student_name],
    ...(r.father_name ? [["Father / والد", r.father_name] as [string, string]] : []),
    ...(r.class_name ? [["Class / کلاس", r.class_name] as [string, string]] : []),
    ...(r.roll_no ? [["Roll no / رول نمبر", r.roll_no] as [string, string]] : []),
    ["Fee month / مہینہ", monthLabel(r.month.slice(0, 7))],
    ["Paid by / ذریعہ", METHOD_LABEL[r.method] ?? r.method],
    ...(r.txn_id ? [["Transaction ID", r.txn_id] as [string, string]] : []),
    ["Confirmed on / تاریخ", formatDateTime(r.paid_at)],
  ];

  return (
    <>
      <Card className="print:border-0 print:shadow-none">
        <CardContent className="flex flex-col gap-5 pt-6">
          {/* ---------- School ---------- */}
          <header className="flex flex-col items-center gap-2 text-center">
            {r.school_logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={r.school_logo_url} alt="" className="h-16 w-16 object-contain" />
            )}
            <h1 className="text-xl font-bold">{r.school_name}</h1>
            {(r.school_address || r.school_phone) && (
              <p className="text-xs text-muted-foreground">
                {[r.school_address, r.school_phone].filter(Boolean).join(" · ")}
              </p>
            )}
          </header>

          <div className="flex items-center justify-between border-y border-border py-3">
            <div>
              <p className="text-sm font-semibold">Fee receipt / فیس رسید</p>
              <p className="font-mono text-sm text-muted-foreground">{receiptLabel(r.receipt_no)}</p>
            </div>
            <span className="rounded-full border-2 border-green-700 px-3 py-1 text-sm font-bold text-green-700">
              PAID / ادا شدہ
            </span>
          </div>

          {/* ---------- Detail ---------- */}
          <dl className="flex flex-col gap-2 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="break-all text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="flex items-center justify-between rounded-lg bg-muted px-4 py-3">
            <p className="text-sm text-muted-foreground">Amount paid / ادا شدہ رقم</p>
            <p className="text-2xl font-bold">{formatRupees(r.amount)}</p>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            This receipt was made by computer after the school confirmed the payment. No signature needed.
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-center gap-2 print:hidden">
        <PrintButton />
        <CopyButton path={`/pay/${token}/receipt`} label="Copy receipt link" />
      </div>
      <p className="text-center text-xs text-muted-foreground">Powered by Feesly</p>
    </>
  );
}
