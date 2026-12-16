"use client";

import { useActionState, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { saveSchoolProfile, type ProfileState, type ProfileValues } from "./actions";
import type { SchoolRow } from "@/lib/school-profile";

export function SettingsForm({ school, canEdit }: { school: SchoolRow; canEdit: boolean }) {
  const [state, action, saving] = useActionState<ProfileState, FormData>(saveSchoolProfile, {});

  // Pehle server ki values, save ke baad jo user ne bheja (taake galti par form khali na ho).
  const v: ProfileValues = state.values ?? {
    name: school.name,
    phone: school.phone ?? "",
    address: school.address ?? "",
    account_title: school.account_title ?? "",
    raast_id: school.raast_id ?? "",
    jazzcash_number: school.jazzcash_number ?? "",
    easypaisa_number: school.easypaisa_number ?? "",
  };
  const err = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-6">
      {!canEdit && (
        <p className="rounded-md border border-border bg-muted px-4 py-3 text-sm">
          Only the school owner can change these settings.
        </p>
      )}

      {/* disabled fieldset = staff ke liye sab kuch sirf dekhne ke liye */}
      <fieldset disabled={!canEdit || saving} className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>School profile</CardTitle>
            <CardDescription>Shown on fee links and receipts.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field id="name" label="School name" defaultValue={v.name} error={err.name} required />
            <Field id="phone" label="Phone" defaultValue={v.phone} error={err.phone} type="tel" />
            <Field id="address" label="Address" defaultValue={v.address} error={err.address} />

            <div className="flex flex-col gap-2">
              <Label htmlFor="logo">Logo</Label>
              <div className="flex items-center gap-4">
                {school.logo_url ? (
                  // Supabase Storage ka public URL. next/image ke liye alag config chahiye, is liye simple <img>.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={school.logo_url}
                    alt="School logo"
                    className="h-16 w-16 rounded-md border border-border object-contain"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground">
                    No logo
                  </div>
                )}
                <Input
                  id="logo"
                  name="logo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="h-auto"
                />
              </div>
              <p className="text-xs text-muted-foreground">PNG, JPG or WEBP, up to 1 MB.</p>
              {err.logo && <p className="text-sm text-destructive">{err.logo}</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment accounts</CardTitle>
            <CardDescription>
              Parents will pay fees directly into these accounts. Fill in the ones your school uses.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field
              id="account_title"
              label="Account title"
              hint="The name parents see in their app before paying."
              defaultValue={v.account_title}
              error={err.account_title}
            />
            <Field
              id="raast_id"
              label="Raast ID"
              hint="Mobile number or IBAN."
              placeholder="03001234567 or PK36..."
              defaultValue={v.raast_id}
              error={err.raast_id}
            />
            <Field
              id="jazzcash_number"
              label="JazzCash number"
              placeholder="03001234567"
              defaultValue={v.jazzcash_number}
              error={err.jazzcash_number}
              type="tel"
            />
            <Field
              id="easypaisa_number"
              label="Easypaisa number"
              placeholder="03451234567"
              defaultValue={v.easypaisa_number}
              error={err.easypaisa_number}
              type="tel"
            />
          </CardContent>
        </Card>
      </fieldset>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state.message && <p className="text-sm text-primary">{state.message}</p>}

      {canEdit && (
        <div>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save settings"}
          </Button>
        </div>
      )}
    </form>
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
