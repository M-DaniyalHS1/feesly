"use client";

import { Button } from "@/components/ui/button";

// Browser ka print dialog. Wahan "Save as PDF" bhi hota hai.
export function PrintButton({ label = "Print / Save PDF" }: { label?: string }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => window.print()} className="print:hidden">
      {label}
    </Button>
  );
}
