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

// Har page ka apna rang (theme). Rang globals.css mein hain.
export type PageTheme = "dashboard" | "payments" | "challans" | "students" | "classes" | "fees" | "settings";

// Har dashboard page ka bahar wala dabba (same padding har jagah).
// data-theme se sidebar aur background us page ke rang mein badal jate hain.
export function PageShell({
  theme,
  className = "max-w-5xl",
  children,
}: {
  theme: PageTheme;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <main data-theme={theme} className={`flex w-full flex-1 flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8 ${className}`}>
      {children}
    </main>
  );
}
