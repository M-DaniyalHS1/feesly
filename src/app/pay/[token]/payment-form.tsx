"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PAY_METHODS } from "@/lib/payments";
import { submitProof, type ProofState } from "./actions";

export function PaymentForm({ token }: { token: string }) {
  const [state, action, sending] = useActionState<ProofState, FormData>(submitProof, {});
  const err = state.fieldErrors ?? {};

  if (state.ok) {
    return (
      <div role="status" className="flex flex-col gap-1 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-green-900">
        <p className="font-semibold">Sent! The school will check and confirm.</p>
        <p lang="ur" dir="rtl" className="text-right">
          بھیج دیا گیا! اسکول تصدیق کر کے رسید دے گا۔
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />

      <fieldset disabled={sending} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <p id="method_label" className="text-sm font-medium">How did you pay? / کیسے ادا کیا؟</p>
          <div role="radiogroup" aria-labelledby="method_label" className="grid gap-2">
            {Object.entries(PAY_METHODS).map(([value, m]) => (
              <label
                key={value}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-border px-3 has-[:checked]:border-primary has-[:checked]:bg-muted"
              >
                <input
                  type="radio"
                  name="method"
                  value={value}
                  defaultChecked={state.values?.method === value}
                  required
                  className="h-4 w-4"
                />
                <span className="flex-1">{m.en}</span>
                <span lang="ur" dir="rtl" className="text-sm text-muted-foreground">
                  {m.ur}
                </span>
              </label>
            ))}
          </div>
          {err.method && <p className="text-sm text-destructive">{err.method}</p>}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="txn_id">Transaction ID / ٹرانزیکشن آئی ڈی</Label>
          <Input
            id="txn_id"
            name="txn_id"
            defaultValue={state.values?.txn_id}
            autoComplete="off"
            autoCapitalize="characters"
            maxLength={60}
            className="h-11 font-mono text-base"
            aria-invalid={Boolean(err.txn_id)}
            aria-describedby="txn_help"
          />
          <p id="txn_help" className="text-xs text-muted-foreground">
            You get it in the SMS or app after paying. / ادائیگی کے بعد SMS یا ایپ میں ملتی ہے۔
          </p>
          {err.txn_id && <p className="text-sm text-destructive">{err.txn_id}</p>}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="proof">Screenshot (optional) / اسکرین شاٹ</Label>
          <Input
            id="proof"
            name="proof"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="h-auto py-2"
            aria-invalid={Boolean(err.proof)}
          />
          <p className="text-xs text-muted-foreground">PNG, JPG or WEBP, up to 5 MB.</p>
          {err.proof && <p className="text-sm text-destructive">{err.proof}</p>}
        </div>

        {state.error && (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full">
          {sending ? "Sending... / بھیج رہے ہیں" : "Send to school / اسکول کو بھیجیں"}
        </Button>
      </fieldset>
    </form>
  );
}
