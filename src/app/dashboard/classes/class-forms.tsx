"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addClass, renameClass, type ClassState } from "./actions";

export function AddClassForm() {
  const [state, action, saving] = useActionState<ClassState, FormData>(addClass, {});
  const formRef = useRef<HTMLFormElement>(null);

  // Class add hone ke baad input khali kar do, taake agli class foran likh sakein.
  useEffect(() => {
    if (state.message) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-2">
      <Label htmlFor="new-class">New class</Label>
      <div className="flex gap-2">
        <Input id="new-class" name="name" placeholder="e.g. Class 5-A" maxLength={50} required />
        <Button type="submit" disabled={saving}>
          {saving ? "Adding..." : "Add class"}
        </Button>
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state.message && <p className="text-sm text-primary">{state.message}</p>}
    </form>
  );
}

export function RenameClassForm({ id, name }: { id: string; name: string }) {
  const [state, action, saving] = useActionState<ClassState, FormData>(renameClass, {});

  return (
    <form action={action} className="flex flex-1 flex-col gap-1">
      <input type="hidden" name="id" value={id} />
      <div className="flex gap-2">
        <Input
          name="name"
          defaultValue={name}
          aria-label={`Name of ${name}`}
          maxLength={50}
          required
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
