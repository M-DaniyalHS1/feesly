import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Proxy (pehle "middleware" kehlata tha) har page request se pehle chalta hai.
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  // Images, CSS, JS aur favicon par proxy na chalayein.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
