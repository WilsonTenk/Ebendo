/**
 * Staff login cookies (Supabase Auth). The browser never talks to Supabase
 * directly, so the cookies can be HttpOnly (scripts can't read them), Secure
 * (HTTPS only, outside local development) and SameSite=Lax. They last 12
 * hours, renewed while staff keep using admin, so a shared shop computer
 * doesn't stay logged in for weeks. Safe to import in middleware.
 */
export const staffCookieOptions = {
  path: "/",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: 12 * 60 * 60,
};
