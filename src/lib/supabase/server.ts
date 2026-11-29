import { createServerClient } from "@supabase/ssr";
import { staffCookieOptions } from "./cookie-options";
import { cookies } from "next/headers";
import { isAdminEmail } from "../admin-emails";

/** Cookie-based client used only for admin login sessions. */
export async function supabaseAuth() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: staffCookieOptions,
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (toSet) => {
          try {
            toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a server component; middleware refreshes the session instead.
          }
        },
      },
    },
  );
}

export { isAdminEmail };

/**
 * Where a staff session stands:
 *  - "none": not logged in, or not an ADMIN_EMAILS account;
 *  - "password": password checked, but no authenticator-app code yet (aal1);
 *  - "full": password + authenticator code (aal2). Only this may use admin.
 */
export async function adminSession() {
  const supabase = await supabaseAuth();
  // getUser() asks Supabase to validate the access token, so the aal claim read below is trustworthy.
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user || !isAdminEmail(user.email)) return { supabase, user: null, level: "none" as const };
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return { supabase, user, level: aal?.currentLevel === "aal2" ? ("full" as const) : ("password" as const) };
}

/** Throws unless the current session is an admin who has passed two-step login (AAL2). Use in every admin server action. */
export async function requireAdmin() {
  const { user, level } = await adminSession();
  if (level !== "full") throw new Error("Not authorised");
  return user!;
}
