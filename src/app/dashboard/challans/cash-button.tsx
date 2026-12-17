"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/copy-button";
import { formatRupees } from "@/lib/fees";
import { receiptLabel } from "@/lib/payments";
import { recordCashPayment, type CashState } from "./actions";

// "Cash" button: parent ne school mein cash diya. Pehle click par confirm
// poochta hai (galti se click na ho), phir challan paid + receipt.
export function CashButton({ invoiceId, amount, token }: { invoiceId: string; amount: number; token: string }) {
  const [state, action, saving] = useActionState<CashState, FormData>(recordCashPayment, {});
  const [confirming, setConfirming] = useState(false);

  if (state.receiptNo) {
    return (
      <div className="flex flex-col items-start gap-1">
        <span role="status" className="text-xs font-medium text-green-700">
          Cash received · {receiptLabel(state.receiptNo)}
        </span>
        <CopyButton path={`/pay/${token}/receipt`} label="Copy receipt" />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1">
      {!confirming ? (
        <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(true)}>
          Cash
        </Button>
      ) : (
        <form action={action} className="flex flex-wrap items-center gap-1">
          <input type="hidden" name="invoice_id" value={invoiceId} />
          <Button type="submit" size="sm" disabled={saving} className="bg-green-700 hover:bg-green-700/90">
            {saving ? "Saving..." : `Got ${formatRupees(amount)}`}
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </form>
      )}
      {state.error && <p className="text-xs text-destructive">{state.error}</p>}
    </div>
  );
}
