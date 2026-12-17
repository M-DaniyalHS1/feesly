import * as React from "react";

// Har dashboard page ke upar title + chhoti line + buttons.
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

// Har dashboard page ka bahar wala dabba (same padding har jagah).
export function PageShell({ className = "max-w-5xl", children }: { className?: string; children: React.ReactNode }) {
  return (
    <main className={`flex w-full flex-1 flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8 ${className}`}>{children}</main>
  );
}
