"use client";

import { useActionState, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import type { StudentValues } from "@/lib/students";
import { saveStudent, type StudentState } from "./actions";

export type ClassOption = { id: string; name: string };

export function StudentForm({
  id,
  initial,
  classes,
}: {
  id?: string;
  initial: StudentValues;
  classes: ClassOption[];
}) {
  const [state, action, saving] = useActionState<StudentState, FormData>(saveStudent, {});
  const v = state.values ?? initial;
  const err = state.fieldErrors ?? {};

  return (
    <Card>
      <CardContent className="pt-6">
        {/* key: galti ke baad form user ki values ke saath dobara bane */}
        <form key={JSON.stringify(v)} action={action} className="flex flex-col gap-4">
          {id && <input type="hidden" name="id" value={id} />}
          <fieldset disabled={saving} className="flex flex-col gap-4">
            <Field id="name" label="Student name" defaultValue={v.name} error={err.name} required maxLength={100} />
            <Field id="father_name" label="Father name" defaultValue={v.father_name} error={err.father_name} maxLength={100} />

            <div className="flex flex-col gap-2">
              <Label htmlFor="class_id">Class</Label>
              <select
                id="class_id"
                name="class_id"
                defaultValue={v.class_id}
                required
                aria-invalid={err.class_id ? true : undefined}
                className="flex h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              >
                <option value="" disabled>
                  Choose a class
                </option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {err.class_id && <p className="text-sm text-destructive">{err.class_id}</p>}
            </div>

            <Field id="roll_no" label="Roll no" defaultValue={v.roll_no} error={err.roll_no} maxLength={20} />
            <Field
              id="parent_phone"
              label="Parent phone"
              hint="The fee link will be sent to this number."
              placeholder="03001234567"
              type="tel"
              defaultValue={v.parent_phone}
              error={err.parent_phone}
              required
            />
          </fieldset>

          {state.error && <p className="text-sm text-destructive">{state.error}</p>}

          <div>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : id ? "Save student" : "Add student"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  ...props
}: { id: string; label: string; hint?: string; error?: string } & ComponentProps<"input">) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} aria-invalid={error ? true : undefined} {...props} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
