import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import { isDemo } from "@/lib/catalog";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], axes: ["opsz"] });

export const metadata: Metadata = {
  title: { default: "Ebendo — Pay small small", template: "%s · Ebendo" },
  description:
    "Home appliances and electronics in Accra. Pay in full, or pay small small: a 20% deposit, then weekly or two-weekly payments over 30, 60 or 90 days. Collect when fully paid.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${bricolage.variable}`} suppressHydrationWarning>
      <body className={`flex min-h-screen flex-col font-sans antialiased`} suppressHydrationWarning>
        {isDemo && (
          <div className="bg-amber-100 px-4 py-1 text-center text-xs text-amber-900">
            Preview mode — showing sample data
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
