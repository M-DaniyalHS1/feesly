"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

// Chhota "Copy" button. `path` do to poora link (website ka address + path) copy hota hai.
export function CopyButton({
  value,
  path,
  label = "Copy",
  copiedLabel = "Copied",
}: {
  value?: string;
  path?: string;
  label?: string;
  copiedLabel?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const text = path ? window.location.origin + path : (value ?? "");
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Purane phones par clipboard API na ho to user khud select kar le.
      window.prompt("Copy:", text);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={copy} aria-live="polite">
      {copied ? copiedLabel : label}
    </Button>
  );
}
