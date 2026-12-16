import { Suspense } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentSchool } from "@/lib/current-school";
import { AddClassForm, RenameClassForm } from "./class-forms";

export default function ClassesPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Classes</h1>
        <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Back to dashboard
        </Link>
      </header>

      {/* Login user ka data har request par alag hai, is liye Suspense ke andar load hota hai. */}
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <ClassList />
      </Suspense>
    </main>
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
