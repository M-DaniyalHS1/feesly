import { Suspense } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentSchool } from "@/lib/current-school";
import { effectiveFee, formatRupees } from "@/lib/fees";
import { StudentFeeForm } from "../../fees/fee-forms";
import { setStudentActive } from "../actions";
import { StudentForm } from "../student-form";

export default function EditStudentPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Edit student</h1>
        <Link href="/dashboard/students" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Back to students
        </Link>
      </header>

      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <EditStudent params={params} />
      </Suspense>
    </main>
  );
}

async function EditStudent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, member } = await getCurrentSchool();
  if (!member) return <p className="text-muted-foreground">You have not added a school yet.</p>;

  const isUuid = /^[0-9a-f-]{36}$/i.test(id);

  // RLS ki wajah se doosre school ka student yahan milega hi nahi.
  const [{ data: student }, { data: classes }] = await Promise.all([
    isUuid
      ? supabase
          .from("students")
          .select("id, name, father_name, roll_no, class_id, parent_phone, is_active, custom_fee, fee_discount")
          .eq("id", id)
          .eq("school_id", member.school_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("classes").select("id, name, monthly_fee").eq("school_id", member.school_id).order("name"),
  ]);

  if (!student) return <p className="text-muted-foreground">Student not found.</p>;

  const classFee = classes?.find((c) => c.id === student.class_id)?.monthly_fee ?? 0;
  const finalFee = effectiveFee(classFee, student.custom_fee, student.fee_discount);

  return (
    <div className="flex flex-col gap-6">
      {!student.is_active && (
        <p className="rounded-md border border-border bg-muted px-4 py-3 text-sm">
          This student is inactive. They will not get new fee bills.
        </p>
      )}

      <StudentForm
        id={student.id}
        classes={classes ?? []}
        initial={{
          name: student.name,
          father_name: student.father_name ?? "",
          roll_no: student.roll_no ?? "",
          class_id: student.class_id,
          parent_phone: student.parent_phone ?? "",
        }}
      />

      <Card>
        <CardHeader>
          <CardTitle>Fee</CardTitle>
          <CardDescription>
            Class fee {formatRupees(classFee)}. This student pays{" "}
            <strong className="text-foreground">{formatRupees(finalFee)}</strong> a month.
          </CardDescription>
        </CardHeader>
        {member.role === "owner" && (
          <CardContent>
            <StudentFeeForm id={student.id} customFee={student.custom_fee} discount={student.fee_discount} />
          </CardContent>
        )}
      </Card>

      <form action={setStudentActive} className="flex items-center gap-3">
        <input type="hidden" name="id" value={student.id} />
        <input type="hidden" name="active" value={String(!student.is_active)} />
        <Button variant="outline">{student.is_active ? "Make inactive" : "Make active again"}</Button>
        <p className="text-sm text-muted-foreground">
          {student.is_active
            ? "Use this when a student leaves the school. Their fee history stays."
            : "Use this if the student comes back."}
        </p>
      </form>
    </div>
  );
}
