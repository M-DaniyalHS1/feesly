import { Suspense } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentSchool } from "@/lib/current-school";
import { cleanSearch } from "@/lib/students";
import { setStudentActive } from "./actions";

const PAGE_SIZE = 50;
const UUID = /^[0-9a-f-]{36}$/i;

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function StudentsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Students</h1>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/classes" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Classes
          </Link>
          <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Back to dashboard
          </Link>
          <Link href="/dashboard/students/new" className={buttonVariants({ size: "sm" })}>
            Add student
          </Link>
        </div>
      </header>

      {/* Login user ka data aur URL filters har request par alag hain, is liye Suspense ke andar. */}
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <StudentList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function one(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

async function StudentList({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const q = cleanSearch(one(sp.q));
  const classId = UUID.test(one(sp.class)) ? one(sp.class) : "";
  const status = ["inactive", "all"].includes(one(sp.status)) ? one(sp.status) : "active";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);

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

  const { data: classes } = await supabase
    .from("classes")
    .select("id, name")
    .eq("school_id", member.school_id)
    .order("name");

  if (!classes?.length) {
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

  // ---------- Students query (filters ke saath) ----------
  let query = supabase
    .from("students")
    .select("id, name, father_name, roll_no, parent_phone, is_active, class_id", { count: "exact" })
    .eq("school_id", member.school_id);

  if (classId) query = query.eq("class_id", classId);
  if (status === "active") query = query.eq("is_active", true);
  if (status === "inactive") query = query.eq("is_active", false);
  if (q) {
    // Naam, father name, roll no ya phone mein kahin bhi mile.
    query = query.or(
      ["name", "father_name", "roll_no", "parent_phone"].map((c) => `${c}.ilike.*${q}*`).join(","),
    );
  }

  const from = (page - 1) * PAGE_SIZE;
  const { data: students, count, error } = await query
    .order("name")
    .order("id")
    .range(from, from + PAGE_SIZE - 1);

  if (error) return <p className="text-sm text-destructive">Could not load students: {error.message}</p>;

  const className = new Map(classes.map((c) => [c.id, c.name]));
  const total = count ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Pagination links mein baqi filters wese hi rakho.
  const pageLink = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (classId) params.set("class", classId);
    if (status !== "active") params.set("status", status);
    if (p > 1) params.set("page", String(p));
    return `/dashboard/students?${params}`;
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Simple GET form: filters URL mein aate hain, is liye link share / refresh par wahi list. */}
      <form className="flex flex-wrap gap-2" action="/dashboard/students">
        <Input
          name="q"
          defaultValue={q}
          placeholder="Search name, father name, roll no or phone"
          aria-label="Search students"
          className="min-w-56 flex-1"
        />
        <select name="class" defaultValue={classId} aria-label="Class" className={selectClass}>
          <option value="">All classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={status} aria-label="Status" className={selectClass}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="all">All</option>
        </select>
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">
        {total} {total === 1 ? "student" : "students"}
      </p>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          {students.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              No students found.{" "}
              <Link href="/dashboard/students/new" className="text-primary underline">
                Add a student
              </Link>
              .
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Father name</th>
                  <th className="px-4 py-3 font-medium">Class</th>
                  <th className="px-4 py-3 font-medium">Roll no</th>
                  <th className="px-4 py-3 font-medium">Parent phone</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3">
                      <Link href={`/dashboard/students/${s.id}`} className="font-medium hover:underline">
                        {s.name}
                      </Link>
                      {!s.is_active && (
                        <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">{s.father_name ?? "-"}</td>
                    <td className="px-4 py-3">{className.get(s.class_id) ?? "-"}</td>
                    <td className="px-4 py-3">{s.roll_no ?? "-"}</td>
                    <td className="px-4 py-3">{s.parent_phone ?? "-"}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Link
                          href={`/dashboard/students/${s.id}`}
                          className={buttonVariants({ variant: "ghost", size: "sm" })}
                        >
                          Edit
                        </Link>
                        <form action={setStudentActive}>
                          <input type="hidden" name="id" value={s.id} />
                          <input type="hidden" name="active" value={String(!s.is_active)} />
                          <Button variant="ghost" size="sm">
                            {s.is_active ? "Make inactive" : "Make active"}
                          </Button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {lastPage > 1 && (
        <div className="flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link href={pageLink(page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted-foreground">
            Page {page} of {lastPage}
          </span>
          {page < lastPage ? (
            <Link href={pageLink(page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Next
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}

const selectClass =
  "flex h-10 rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
