import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
const host = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
};

/**
 * Content-Security-Policy: what the browser may load. Pages only use our own
 * scripts and styles, product photos from Supabase Storage, and the Google
 * map on /contact. Next.js needs inline scripts for its page data, hence
 * 'unsafe-inline' for scripts (output is escaped by React; no raw HTML is rendered).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${supabaseUrl ? " " + new URL(supabaseUrl).origin : ""}`,
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "frame-src https://maps.google.com https://www.google.com",
  "frame-ancestors 'none'",
  // Payments redirect to Paystack's checkout after the form is sent.
  "form-action 'self' https://checkout.paystack.com",
  "base-uri 'self'",
  "object-src 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // HTTPS only, for 2 years, on every subdomain (Vercel already redirects http -> https).
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Vercel caps request bodies at 4.5 MB. Product photos are shrunk in the
      // browser (~200–400 KB each) before upload, so 4 photos fit easily.
      bodySizeLimit: "4mb",
      // CSRF: Next.js refuses server-action posts whose Origin doesn't match the
      // site. Only the shop's own domain is allowed (NEXT_PUBLIC_SITE_URL).
      ...(host(siteUrl) ? { allowedOrigins: [host(siteUrl)] } : {}),
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
