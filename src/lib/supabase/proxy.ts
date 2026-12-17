import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Yeh pages login ke baghair khul sakte hain.
const PUBLIC_PATHS = ["/", "/login"];

// Har request par Supabase login session refresh karta hai,
// aur jo user login nahi hai usay protected pages se /login par bhej deta hai.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims() token ko verify karta hai. Is line aur createServerClient ke
  // beech koi aur code na likhein, warna users randomly logout ho sakte hain.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const path = request.nextUrl.pathname;
  // /pay/<token>: parent ka fee page, login nahi chahiye.
  const isPublic = PUBLIC_PATHS.includes(path) || path.startsWith("/pay/");
  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  return response;
}
