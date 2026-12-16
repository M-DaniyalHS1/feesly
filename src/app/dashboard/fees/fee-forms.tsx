"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveClassFee, saveStudentFee, type FeeState } from "./actions";

export function ClassFeeForm({ id, name, fee }: { id: string; name: string; fee: number }) {
  const [state, action, saving] = useActionState<FeeState, FormData>(saveClassFee, {});

  return (
    <form action={action} className="flex flex-col gap-1">
      <input type="hidden" name="id" value={id} />
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Rs</span>
        <Input
          name="monthly_fee"
          defaultValue={fee || ""}
          placeholder="0"
          inputMode="numeric"
          aria-label={`Monthly fee of ${name}`}
          className="w-32"
        />
        <Button type="submit" variant="outline" size="sm" disabled={saving} className="h-10">
          {saving ? "Saving..." : "Save"}
        </Button>
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state.message && <p className="text-sm text-primary">{state.message}</p>}
    </form>
  );
}

// Student edit page par: is student ki alag fee aur discount (sirf owner ko dikhta hai).
export function StudentFeeForm({
  id,
  customFee,
  discount,
}: {
  id: string;
  customFee: number | null;
  discount: number;
}) {
  const [state, action, saving] = useActionState<FeeState, FormData>(saveStudentFee, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="custom_fee">Own monthly fee (Rs)</Label>
          <Input
            id="custom_fee"
            name="custom_fee"
            defaultValue={customFee ?? ""}
            placeholder="Same as class"
            inputMode="numeric"
          />
          <p className="text-xs text-muted-foreground">Leave empty to use the class fee.</p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="fee_discount">Discount every month (Rs)</Label>
          <Input
            id="fee_discount"
            name="fee_discount"
            defaultValue={discount || ""}
            placeholder="0"
            inputMode="numeric"
          />
          <p className="text-xs text-muted-foreground">For example sibling or staff child discount.</p>
        </div>
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state.message && <p className="text-sm text-primary">{state.message}</p>}
      <div>
        <Button type="submit" variant="outline" disabled={saving}>
          {saving ? "Saving..." : "Save fee"}
        </Button>
      </div>
    </form>
  );
}
