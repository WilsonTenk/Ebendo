import { createServerClient } from "@supabase/ssr";
import { staffCookieOptions } from "@/lib/supabase/cookie-options";
import { NextResponse, type NextRequest } from "next/server";
import { isAdminEmail } from "@/lib/admin-emails";

/**
 * Guards /admin: refreshes the Supabase session and requires an ADMIN_EMAILS
 * login that has also passed the authenticator-app step (AAL2).
 *  - /admin/login is open to everyone;
 *  - /admin/mfa needs a correct password (AAL1);
 *  - everything else needs AAL2, otherwise it goes to /admin/mfa or /admin/login.
 */
export async function middleware(req: NextRequest) {
  // Local design preview: no Supabase configured and not a production build -> show admin with sample data.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NODE_ENV !== "production") {
    return NextResponse.next();
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return new NextResponse("Admin is not configured", { status: 503 });
  }

  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: staffCookieOptions,
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          toSet.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    },
  );

  const path = req.nextUrl.pathname;
  if (path === "/admin/login") return res;

  const { data } = await supabase.auth.getUser();
  if (!isAdminEmail(data.user?.email)) return redirectKeepingCookies("/admin/login", req, res);
  if (path === "/admin/mfa") return res;

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") return redirectKeepingCookies("/admin/mfa", req, res);
  return res;
}

/** A redirect that still carries any refreshed session cookies. */
function redirectKeepingCookies(to: string, req: NextRequest, res: NextResponse) {
  const out = NextResponse.redirect(new URL(to, req.url));
  res.cookies.getAll().forEach((c) => out.cookies.set(c));
  return out;
}

export const config = { matcher: ["/admin/:path*"] };
