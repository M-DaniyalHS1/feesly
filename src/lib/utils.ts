import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Tailwind classes ko safely jodne ke liye helper (shadcn ka standard helper).
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
