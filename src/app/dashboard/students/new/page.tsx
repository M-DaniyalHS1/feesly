import { Suspense } from "react";
import Link from "next/link";
import { PageHeader, PageShell } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentSchool } from "@/lib/current-school";
import { StudentForm } from "../student-form";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function NewStudentPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <PageShell theme="students" className="max-w-2xl">
      <PageHeader title="Add student">
        <Link href="/dashboard/students" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Back to students
        </Link>
      </PageHeader>

      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <NewStudent searchParams={searchParams} />
      </Suspense>
    </PageShell>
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
