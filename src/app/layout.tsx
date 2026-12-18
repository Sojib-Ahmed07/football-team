import type { Metadata, Viewport } from "next";
import { Nav } from "@/components/nav";
import { PwaRegister } from "@/components/pwa";
import { isAdmin } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Football Teams", template: "%s · Football Teams" },
  description: "Add players, rate them and make fair, balanced football teams.",
  applicationName: "Football Teams",
  appleWebApp: { capable: true, title: "Football", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <PwaRegister />
        <Nav admin={await isAdmin()} />
        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:pb-12">{children}</main>
      </body>
    </html>
  );
}
