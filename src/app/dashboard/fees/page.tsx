import { Suspense } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentSchool } from "@/lib/current-school";
import { formatRupees } from "@/lib/fees";
import { ClassFeeForm } from "./fee-forms";

export default function FeesPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Fee setup</h1>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/challans" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Challans
          </Link>
          <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Back to dashboard
          </Link>
        </div>
      </header>

      {/* Login user ka data har request par alag hai, is liye Suspense ke andar load hota hai. */}
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <FeeList />
      </Suspense>
    </main>
  );
}

async function FeeList() {
  const { supabase, member } = await getCurrentSchool();
  if (!member) {
    return (
      <p className="text-muted-foreground">
        You have not added a school yet.{" "}
        <Link href="/dashboard" className="text-primary underline">
          Add it on the dashboard
        </Link>
        .
      </p>
    );
  }
  const isOwner = member.role === "owner";

  const [{ data: classes, error }, { data: special }] = await Promise.all([
    supabase
      .from("classes")
      .select("id, name, monthly_fee")
      .eq("school_id", member.school_id)
      .order("name"),
    // Jin active students ki alag fee ya discount hai.
    supabase
      .from("students")
      .select("id, name, custom_fee, fee_discount, class_id")
      .eq("school_id", member.school_id)
      .eq("is_active", true)
      .or("custom_fee.not.is.null,fee_discount.gt.0")
      .order("name")
      .limit(200),
  ]);

  if (error) return <p className="text-sm text-destructive">Could not load classes: {error.message}</p>;

  if (!classes.length) {
    return (
      <p className="text-muted-foreground">
        First add your classes.{" "}
        <Link href="/dashboard/classes" className="text-primary underline">
          Go to Classes
        </Link>
        .
      </p>
    );
  }

  const className = new Map(classes.map((c) => [c.id, c.name]));

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Monthly fee by class</CardTitle>
          <CardDescription>
            {isOwner
              ? "Every active student in a class pays this fee each month, unless you set their own fee or a discount."
              : "Only the school owner can change fees."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {classes.map((c) => (
            <div key={c.id} className="flex flex-wrap items-start justify-between gap-2">
              <span className="pt-2.5 font-medium">{c.name}</span>
              {isOwner ? (
                <ClassFeeForm id={c.id} name={c.name} fee={c.monthly_fee} />
              ) : (
                <span className="pt-2.5">{formatRupees(c.monthly_fee)}</span>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Students with their own fee or discount</CardTitle>
          <CardDescription>
            To change one, open the student and use the Fee box. Changes apply to new challans only.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!special?.length ? (
            <p className="text-sm text-muted-foreground">None yet. Everyone pays their class fee.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border text-sm">
              {special.map((s) => (
                <li key={s.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <Link href={`/dashboard/students/${s.id}`} className="font-medium hover:underline">
                    {s.name}{" "}
                    <span className="font-normal text-muted-foreground">({className.get(s.class_id)})</span>
                  </Link>
                  <span className="text-muted-foreground">
                    {s.custom_fee !== null && `Own fee ${formatRupees(s.custom_fee)}`}
                    {s.custom_fee !== null && s.fee_discount > 0 && " · "}
                    {s.fee_discount > 0 && `Discount ${formatRupees(s.fee_discount)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
