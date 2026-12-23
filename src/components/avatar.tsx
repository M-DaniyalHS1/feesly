import { cn } from "@/lib/utils";

// Naam ke pehle do huroof wala gol nishan, misal "Usman Tariq" -> "UT".
export function Avatar({ name, className }: { name: string; className?: string }) {
  const ini = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span className={cn("grid size-9 flex-none place-items-center rounded-full text-xs font-bold", className)}>
      {ini}
    </span>
  );
}
