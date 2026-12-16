import { Suspense } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentSchool } from "@/lib/current-school";
import { StudentForm } from "../student-form";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function NewStudentPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Add student</h1>
        <Link href="/dashboard/students" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Back to students
        </Link>
      </header>

      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <NewStudent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function NewStudent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase, member } = await getCurrentSchool();
  if (!member) return <p className="text-muted-foreground">You have not added a school yet.</p>;

  const { data: classes } = await supabase
    .from("classes")
    .select("id, name")
    .eq("school_id", member.school_id)
    .order("name");

  if (!classes?.length) {
    return (
      <p className="text-muted-foreground">
        First add a class.{" "}
        <Link href="/dashboard/classes" className="text-primary underline">
          Go to Classes
        </Link>
        .
      </p>
    );
  }

  // ?class=... ho to woh class pehle se chuni hui ho.
  const wanted = typeof sp.class === "string" ? sp.class : "";
  const classId = classes.some((c) => c.id === wanted) ? wanted : "";

  return (
    <StudentForm
      classes={classes}
      initial={{ name: "", father_name: "", roll_no: "", class_id: classId, parent_phone: "" }}
    />
  );
}
