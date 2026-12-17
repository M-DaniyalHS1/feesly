"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Phone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/avatar";
import { formatRupees } from "@/lib/fees";
import { cn } from "@/lib/utils";

// dashboard_defaulters() ka ek row.
export type Defaulter = {
  student_id: string;
  name: string;
  father_name: string | null;
  roll_no: string | null;
  parent_phone: string | null;
  class_id: string | null;
  class_name: string | null;
  months_due: number;
  amount_due: number;
};

const SHOW = 25;

// "03001234567" -> "0300 1234567"
function prettyPhone(p: string) {
  return p.length === 11 ? `${p.slice(0, 4)} ${p.slice(4)}` : p;
}

// Jinhon ne is mahine fee nahi di, class ke filter ke saath.
export function DefaulterList({ rows, month }: { rows: Defaulter[]; month: string }) {
  const [cls, setCls] = useState<string>("all");
  const [showAll, setShowAll] = useState(false);

  const classes = useMemo(() => {
    const m = new Map<string, { name: string; count: number }>();
    for (const r of rows) {
      const key = r.class_id ?? "none";
      const c = m.get(key) ?? { name: r.class_name ?? "No class", count: 0 };
      c.count++;
      m.set(key, c);
    }
    return [...m.entries()];
  }, [rows]);

  const filtered = cls === "all" ? rows : rows.filter((r) => (r.class_id ?? "none") === cls);
  const visible = showAll ? filtered : filtered.slice(0, SHOW);
  const total = filtered.reduce((s, r) => s + r.amount_due, 0);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-bold">
          Not paid yet{" "}
          <span lang="ur" dir="rtl" className="text-[13px] font-normal text-muted-foreground">
            فیس باقی
          </span>
        </h2>
        <span className="text-[13px] font-semibold text-primary">
          {filtered.length} {filtered.length === 1 ? "student" : "students"}, {formatRupees(total)}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Everyone has paid or sent proof for this month.
        </p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by class">
            <FilterChip on={cls === "all"} onClick={() => setCls("all")}>
              All <b>{rows.length}</b>
            </FilterChip>
            {classes.map(([id, c]) => (
              <FilterChip key={id} on={cls === id} onClick={() => setCls(id)}>
                {c.name} <b>{c.count}</b>
              </FilterChip>
            ))}
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-xs text-muted-foreground">
                  <th className="rounded-l-lg px-2 py-2.5 sm:px-3 font-semibold">Student</th>
                  <th className="hidden px-2 py-2.5 sm:px-3 font-semibold sm:table-cell">Class</th>
                  <th className="hidden px-2 py-2.5 sm:px-3 font-semibold sm:table-cell">Due for</th>
                  <th className="px-2 py-2.5 sm:px-3 text-right font-semibold">Amount</th>
                  <th className="rounded-r-lg px-2 py-2.5 sm:px-3 text-right font-semibold">Parent</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const due = `${r.months_due} ${r.months_due === 1 ? "month" : "months"}`;
                  return (
                    <tr key={r.student_id} className="border-b border-border">
                      <td className="px-2 py-3 sm:px-3">
                        <Link href={`/dashboard/students/${r.student_id}`} className="flex items-center gap-2.5">
                          <Avatar name={r.name} className="size-8 bg-indigo-50 text-indigo-700" />
                          <span className="min-w-0">
                            <span className="block font-medium hover:underline">{r.name}</span>
                            <span className="block text-xs text-muted-foreground">
                              {[r.class_name, r.roll_no && `Roll ${r.roll_no}`].filter(Boolean).join(", ")}
                              </span>
                            <span className={cn("block text-xs font-semibold sm:hidden", r.months_due > 1 ? "text-due" : "text-amber-700")}>
                              {due} due
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="hidden px-2 py-3 sm:px-3 sm:table-cell">{r.class_name ?? "-"}</td>
                      <td className="hidden px-2 py-3 sm:px-3 sm:table-cell">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
                            r.months_due > 1 ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800",
                          )}
                        >
                          {due}
                        </span>
                      </td>
                      <td className="px-2 py-3 sm:px-3 text-right font-bold whitespace-nowrap">{formatRupees(r.amount_due)}</td>
                      <td className="px-2 py-3 sm:px-3 text-right">
                        {r.parent_phone ? (
                          <a
                            href={`tel:${r.parent_phone}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 px-2.5 py-1.5 text-[13px] font-semibold whitespace-nowrap text-primary hover:bg-teal-50"
                            aria-label={`Call ${r.name}'s parent, ${r.parent_phone}`}
                          >
                            <Phone className="size-3.5" />
                            <span className="hidden sm:inline">{prettyPhone(r.parent_phone)}</span>
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filtered.length > SHOW && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="mt-3 w-full rounded-lg border border-border py-2.5 text-sm font-semibold hover:bg-muted"
            >
              {showAll ? "Show less" : `Show all ${filtered.length}`}
            </button>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            &quot;Due for&quot; counts every unpaid month up to this one.{" "}
            <Link href={`/dashboard/challans?month=${month}`} className="text-primary underline">
              Open challans
            </Link>{" "}
            to copy a parent&apos;s fee link.
          </p>
        </>
      )}
    </Card>
  );
}

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "rounded-lg border px-3 py-1.5 text-[13px] font-medium [&>b]:ml-1 [&>b]:font-bold",
        on ? "border-foreground bg-foreground text-white" : "border-border text-muted-foreground hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}
