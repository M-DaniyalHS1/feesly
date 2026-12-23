"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { MessageCircle, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/copy-button";
import { feeMessage, receiptMessage, smsUrl, whatsappUrl, type ParentMessage } from "@/lib/messages";
import { setLinkSent } from "./actions";

type Props = {
  invoiceId: string;
  studentId: string;
  token: string;
  status: string;
  phone: string | null;
  sentAt: string | null;
  message: ParentMessage;
};

function sentDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Karachi" });
}

// Challan ke link ke buttons: WhatsApp, SMS, Copy.
// - unpaid: fee ka link, aur click par "Sent" yaad rakha jata hai
// - paid: receipt ka link
// - proof aa chuka (check baqi): parent ko dobara fee mangne ki zaroorat nahi, sirf copy
export function SendLink({ invoiceId, studentId, token, status, phone, sentAt, message }: Props) {
  const [sent, setSent] = useState(sentAt);
  const [error, setError] = useState<string>();
  const [saving, startTransition] = useTransition();

  const paid = status === "paid";
  const path = paid ? `/pay/${token}/receipt` : `/pay/${token}`;
  const what = paid ? "receipt" : "fee link";

  function save(value: boolean) {
    startTransition(async () => {
      const result = await setLinkSent(invoiceId, value).catch(() => ({ error: "Could not save. Check your internet." }));
      setError(result.error);
      if (!result.error) setSent(value ? new Date().toISOString() : null);
    });
  }

  function send(app: "whatsapp" | "sms") {
    if (!phone) return;
    const url = window.location.origin + path;
    const text = paid ? receiptMessage(message, url) : feeMessage(message, url);
    if (status === "unpaid") save(true);
    if (app === "whatsapp") window.open(whatsappUrl(phone, text), "_blank", "noopener");
    else window.location.href = smsUrl(phone, text);
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-1">
        {status !== "pending_verification" && phone && (
          <>
            <Button
              type="button"
              size="sm"
              className="bg-green-700 text-white hover:bg-green-700/90"
              onClick={() => send("whatsapp")}
              aria-label={`Send ${what} to ${message.studentName}'s parent on WhatsApp`}
            >
              <MessageCircle className="size-4" />
              WhatsApp
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => send("sms")}
              aria-label={`Send ${what} to ${message.studentName}'s parent by SMS`}
            >
              <MessageSquare className="size-4" />
              SMS
            </Button>
          </>
        )}
        <CopyButton path={path} label={paid ? "Copy receipt" : "Copy link"} />
      </div>

      {status !== "pending_verification" && !phone && (
        <Link href={`/dashboard/students/${studentId}`} className="text-xs text-primary underline">
          Add parent phone to send
        </Link>
      )}
      {status === "unpaid" && sent && (
        <p className="text-xs text-muted-foreground">
          <span role="status" className="font-medium text-green-700">
            Sent {sentDate(sent)}
          </span>
          {" · "}
          {/* App khul gayi lekin message nahi bheja? Yahan se wapas. */}
          <button type="button" className="underline disabled:opacity-50" disabled={saving} onClick={() => save(false)}>
            Mark as not sent
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
