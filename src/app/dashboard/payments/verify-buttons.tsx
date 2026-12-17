"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { REJECT_REASON_MAX } from "@/lib/payments";
import { approvePayment, rejectPayment, type VerifyState } from "./actions";

// Har payment ke saath: "Approve" (ek click) aur "Reject" (wajah likh kar).
export function VerifyButtons({ paymentId }: { paymentId: string }) {
  const [approveState, approve, approving] = useActionState<VerifyState, FormData>(approvePayment, {});
  const [rejectState, reject, rejecting] = useActionState<VerifyState, FormData>(rejectPayment, {});
  const [showReject, setShowReject] = useState(false);
  const busy = approving || rejecting;

  const state = approveState.done || approveState.error ? approveState : rejectState;
  if (state.done) {
    return (
      <p role="status" className={`text-sm ${state.done === "approved" ? "text-green-700" : "text-muted-foreground"}`}>
        {state.message}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {!showReject ? (
        <div className="flex flex-wrap gap-2">
          <form action={approve}>
            <input type="hidden" name="payment_id" value={paymentId} />
            <Button type="submit" size="sm" disabled={busy} className="bg-green-700 hover:bg-green-700/90">
              {approving ? "Approving..." : "Approve"}
            </Button>
          </form>
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setShowReject(true)}>
            Reject
          </Button>
        </div>
      ) : (
        <form action={reject} className="flex flex-col gap-2">
          <input type="hidden" name="payment_id" value={paymentId} />
          <Input
            name="reason"
            maxLength={REJECT_REASON_MAX}
            placeholder="Reason for parent, e.g. Amount not received"
            aria-label="Reason"
            autoFocus
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="outline" disabled={busy} className="text-destructive">
              {rejecting ? "Rejecting..." : "Confirm reject"}
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setShowReject(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
    </div>
  );
}
