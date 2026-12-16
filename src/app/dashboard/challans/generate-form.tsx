"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { generateChallans, type GenerateState } from "./actions";

export function GenerateForm({
  month,
  monthName,
  defaultDue,
}: {
  month: string;
  monthName: string;
  defaultDue: string;
}) {
  const [state, action, saving] = useActionState<GenerateState, FormData>(generateChallans, {});

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="month" value={month} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="due_date">Due date</Label>
          <Input id="due_date" name="due_date" type="date" defaultValue={defaultDue} required className="w-44" />
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? "Creating..." : `Create challans for ${monthName}`}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Makes one challan for every active student. Safe to press again: students who already have a
        challan for this month are skipped.
      </p>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state.message && <p className="text-sm text-primary">{state.message}</p>}
    </form>
  );
}
