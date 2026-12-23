import { Suspense } from "react";
import Link from "next/link";
import { PageHeader, PageShell } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentSchool } from "@/lib/current-school";
import { AddClassForm, RenameClassForm } from "./class-forms";

export default function ClassesPage() {
  return (
    <PageShell theme="classes" className="max-w-3xl">
      <PageHeader title="Classes" description="Add the classes in your school." />

      {/* Login user ka data har request par alag hai, is liye Suspense ke andar load hota hai. */}
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <ClassList />
      </Suspense>
    </PageShell>
  );
}

async function ClassList() {
  const { supabase, member } = await getCurrentSchool();
  if (!member) return <NoSchool />;

  // Har class ke saath uske active students ki ginti.
  const { data: classes, error } = await supabase
    .from("classes")
    .select("id, name, students(count)")
    .eq("school_id", member.school_id)
    .eq("students.is_active", true)
    .order("name");

  if (error) return <p className="text-sm text-destructive">Could not load classes: {error.message}</p>;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="pt-6">
          <AddClassForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All classes</CardTitle>
          <CardDescription>Change a name and press Save.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {classes.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No classes yet. Add your first class above, then add students to it.
            </p>
          )}
          {classes.map((c) => {
            const count = (c.students as unknown as { count: number }[])[0]?.count ?? 0;
            return (
              <div key={c.id} className="flex items-start gap-3">
                <RenameClassForm id={c.id} name={c.name} />
                <Link
                  href={`/dashboard/students?class=${c.id}`}
                  className="w-28 shrink-0 pt-2.5 text-right text-sm text-primary underline"
                >
                  {count} {count === 1 ? "student" : "students"}
                </Link>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

function NoSchool() {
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
