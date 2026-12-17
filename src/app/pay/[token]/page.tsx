import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CopyButton } from "@/components/copy-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatRupees, monthLabel } from "@/lib/fees";
import { isToken, type PublicInvoice } from "@/lib/payments";
import { createPublicClient } from "@/lib/supabase/public";
import { PaymentForm } from "./payment-form";

// Yeh page Google mein na aaye (link mein token hai).
export const metadata: Metadata = {
  title: "Pay school fee",
  robots: { index: false, follow: false },
};

type Params = Promise<{ token: string }>;

export default function PayPage({ params }: { params: Params }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 py-6">
      {/* Har token ka data alag hai, is liye Suspense ke andar (cacheComponents). */}
      <Suspense fallback={<p className="text-muted-foreground">Loading... / لوڈ ہو رہا ہے</p>}>
        <PayContent params={params} />
      </Suspense>
    </main>
  );
}

// Chhota Urdu text (right-to-left).
function Ur({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span lang="ur" dir="rtl" className={`block text-right ${className}`}>
      {children}
    </span>
  );
}

async function PayContent({ params }: { params: Params }) {
  const { token } = await params;

  let invoice: PublicInvoice | null = null;
  let rejection: string | null = null;
  if (isToken(token)) {
    const client = createPublicClient();
    const [{ data }, { data: rej }] = await Promise.all([
      client.rpc("get_invoice_by_token", { token }).maybeSingle<PublicInvoice>(),
      // Pichli proof reject hui thi? (Sirf unpaid challan par text aata hai.)
      client.rpc("get_last_rejection_by_token", { token }),
    ]);
    invoice = data;
    rejection = typeof rej === "string" ? rej : null;
  }

  if (!invoice) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-2 pt-6">
          <p className="font-semibold">This fee link is not valid.</p>
          <p className="text-sm text-muted-foreground">Please check the link or contact the school.</p>
          <Ur className="text-sm text-muted-foreground">یہ فیس لنک درست نہیں۔ براہ کرم اسکول سے رابطہ کریں۔</Ur>
        </CardContent>
      </Card>
    );
  }

  const inv = invoice;
  const month = monthLabel(inv.month.slice(0, 7));
  const accounts = [
    { key: "raast", label: "Raast ID / IBAN", value: inv.raast_id },
    { key: "jazzcash", label: "JazzCash", value: inv.jazzcash_number },
    { key: "easypaisa", label: "Easypaisa", value: inv.easypaisa_number },
  ].filter((a): a is { key: string; label: string; value: string } => Boolean(a.value));

  return (
    <>
      {/* ---------- School ---------- */}
      <header className="flex items-center gap-3">
        {inv.school_logo_url && (
          // Public logo URL (Supabase Storage). next/image ke liye alag config chahiye, is liye <img>.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={inv.school_logo_url}
            alt=""
            className="h-12 w-12 rounded-md border border-border object-contain"
          />
        )}
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold">{inv.school_name}</h1>
          <p className="text-sm text-muted-foreground">Fee challan / فیس چالان</p>
        </div>
      </header>

      {/* ---------- Challan ---------- */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-lg font-semibold">{inv.student_name}</p>
              <p className="text-sm text-muted-foreground">
                {[
                  inv.father_name && `Father: ${inv.father_name}`,
                  inv.class_name && `Class ${inv.class_name}`,
                  inv.roll_no && `Roll ${inv.roll_no}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <StatusBadge status={inv.status} />
          </div>

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Month / مہینہ</dt>
              <dd className="font-medium">{month}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Due date / آخری تاریخ</dt>
              <dd className="font-medium">{formatDate(inv.due_date)}</dd>
            </div>
          </dl>

          <div className="flex items-center justify-between rounded-lg bg-muted px-4 py-3">
            <div>
              <p className="text-sm text-muted-foreground">Amount / رقم</p>
              <p className="text-2xl font-bold">{formatRupees(inv.amount)}</p>
            </div>
            {inv.status !== "paid" && <CopyButton value={String(inv.amount)} />}
          </div>
        </CardContent>
      </Card>

      {inv.status === "paid" ? (
        <Notice tone="success">
          <p className="font-semibold">Fee paid. Thank you!</p>
          <Ur>فیس ادا ہو چکی ہے۔ شکریہ!</Ur>
          <Link
            href={`/pay/${token}/receipt`}
            className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-2 self-start`}
          >
            View receipt / رسید دیکھیں
          </Link>
        </Notice>
      ) : (
        <>
          {inv.status === "unpaid" && rejection && (
            <Notice tone="error">
              <p className="font-semibold">The school could not confirm your last payment.</p>
              <p className="text-sm">Reason: {rejection}</p>
              <p className="text-sm">Please check and send the details again, or call the school.</p>
              <Ur className="text-sm">اسکول آپ کی پچھلی ادائیگی کی تصدیق نہیں کر سکا۔ براہ کرم دوبارہ تفصیل بھیجیں یا اسکول کو کال کریں۔</Ur>
            </Notice>
          )}

          {inv.status === "pending_verification" && (
            <Notice>
              <p className="font-semibold">We got your payment details.</p>
              <p className="text-sm">The school will check and confirm soon.</p>
              <Ur className="text-sm">آپ کی ادائیگی کی تفصیل مل گئی ہے۔ اسکول جلد تصدیق کرے گا۔</Ur>
            </Notice>
          )}

          {/* ---------- Step 1: paise bhejein ---------- */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Step 1: Send the fee</CardTitle>
              <Ur className="text-sm text-muted-foreground">پہلا قدم: نیچے دیے گئے اکاؤنٹ میں فیس بھیجیں</Ur>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {accounts.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  The school has not added an online account yet. Please pay at the school office.
                  <Ur className="mt-1">اسکول نے ابھی آن لائن اکاؤنٹ نہیں دیا۔ براہ کرم دفتر میں ادائیگی کریں۔</Ur>
                </p>
              ) : (
                <>
                  {inv.account_title && (
                    <p className="text-sm">
                      Account name / اکاؤنٹ کا نام: <span className="font-semibold">{inv.account_title}</span>
                    </p>
                  )}
                  <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
                    {accounts.map((a) => (
                      <li key={a.key} className="flex items-center justify-between gap-3 px-3 py-2">
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">{a.label}</p>
                          <p className="break-all font-mono text-base">{a.value}</p>
                        </div>
                        <CopyButton value={a.value} />
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-muted-foreground">
                    Check the account name in your app before you pay.
                    <Ur>ادائیگی سے پہلے اپنی ایپ میں اکاؤنٹ کا نام ضرور چیک کریں۔</Ur>
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          {/* ---------- Step 2: proof bhejein ---------- */}
          {inv.can_submit ? (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  {inv.status === "pending_verification" ? "Sent wrong details? Send again" : "Step 2: Tell the school"}
                </CardTitle>
                <Ur className="text-sm text-muted-foreground">
                  دوسرا قدم: ٹرانزیکشن آئی ڈی یا اسکرین شاٹ بھیجیں
                </Ur>
              </CardHeader>
              <CardContent>
                <PaymentForm token={token} />
              </CardContent>
            </Card>
          ) : (
            <Notice>
              <p className="text-sm">Too many tries for today. Please contact the school.</p>
              <Ur className="text-sm">آج کے لیے بہت زیادہ کوشش ہو گئی۔ براہ کرم اسکول سے رابطہ کریں۔</Ur>
            </Notice>
          )}
        </>
      )}

      {inv.school_phone && (
        <p className="text-center text-sm text-muted-foreground">
          Questions? Call the school / سوال؟ اسکول کو کال کریں
          <br />
          <a href={`tel:${inv.school_phone}`} dir="ltr" className="font-medium text-primary underline">
            {inv.school_phone}
          </a>
        </p>
      )}
      <p className="text-center text-xs text-muted-foreground">Powered by Feesly</p>
    </>
  );
}

const STATUS: Record<PublicInvoice["status"], { en: string; ur: string; cls: string }> = {
  unpaid: { en: "Unpaid", ur: "غیر ادا شدہ", cls: "bg-red-100 text-red-800" },
  pending_verification: { en: "Checking", ur: "تصدیق جاری", cls: "bg-amber-100 text-amber-800" },
  paid: { en: "Paid", ur: "ادا شدہ", cls: "bg-green-100 text-green-800" },
};

function StatusBadge({ status }: { status: PublicInvoice["status"] }) {
  const s = STATUS[status];
  return (
    <span className={`shrink-0 rounded-full px-3 py-1 text-center text-xs font-medium ${s.cls}`}>
      {s.en} / {s.ur}
    </span>
  );
}

const NOTICE_TONE = {
  success: "border-green-200 bg-green-50 text-green-900",
  error: "border-red-200 bg-red-50 text-red-900",
  info: "border-amber-200 bg-amber-50 text-amber-900",
};

function Notice({ children, tone = "info" }: { children: React.ReactNode; tone?: keyof typeof NOTICE_TONE }) {
  return (
    <div
      role="status"
      className={`flex flex-col gap-1 rounded-lg border px-4 py-3 ${NOTICE_TONE[tone]}`}
    >
      {children}
    </div>
  );
}
