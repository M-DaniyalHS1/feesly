import { Suspense } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { logout } from "../login/actions";
import { createSchool } from "./actions";

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/payments" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Payments
          </Link>
          <Link href="/dashboard/challans" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Challans
          </Link>
          <Link href="/dashboard/fees" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Fees
          </Link>
          <Link href="/dashboard/students" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Students
          </Link>
          <Link href="/dashboard/classes" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Classes
          </Link>
          <Link href="/dashboard/settings" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Settings
          </Link>
          <form action={logout}>
            <Button variant="ghost" size="sm">Log out</Button>
          </form>
        </div>
      </header>

      {/* Login user ka data har request par alag hai, is liye Suspense ke andar load hota hai. */}
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <SchoolOverview />
      </Suspense>
    </main>
  );
}

async function SchoolOverview() {
  const supabase = await createClient();

  // RLS ki wajah se yahan sirf user ke apne school(s) aate hain.
  const { data: school } = await supabase
    .from("schools")
    .select("id, name")
    .limit(1)
    .maybeSingle();

  if (!school) return <CreateSchoolCard />;

  const { count: studentCount } = await supabase
    .from("students")
    .select("*", { count: "exact", head: true })
    .eq("school_id", school.id)
    .eq("is_active", true);

  // Kitni payments staff ke check ke liye ruki hain.
  const { count: toCheck } = await supabase
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("school_id", school.id)
    .eq("status", "submitted");

  return (
    <div className="flex flex-col gap-6">
      <p className="text-lg text-muted-foreground">{school.name}</p>
      {!!toCheck && (
        <Link
          href="/dashboard/payments"
          className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 hover:bg-amber-100"
        >
          <span className="font-medium">
            {toCheck} {toCheck === 1 ? "payment is" : "payments are"} waiting for your check
          </span>
          <span className="text-sm underline">Check now</span>
        </Link>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Active students" value={String(studentCount ?? 0)} />
        <StatCard label="Collected this month" value="Rs 0" />
        <StatCard label="Pending this month" value="Rs 0" />
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}

function CreateSchoolCard() {
  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle>Add your school</CardTitle>
        <CardDescription>You will be the owner. You can add staff later.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={createSchool} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">School name</Label>
            <Input id="name" name="name" placeholder="e.g. Al-Noor Public School" required />
          </div>
          <Button type="submit">Create school</Button>
        </form>
      </CardContent>
    </Card>
  );
}
