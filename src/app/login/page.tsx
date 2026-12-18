import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { authConfigured } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-sm flex-col justify-center">
      <div className="mb-6 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" width={56} height={56} className="mx-auto mb-3 h-14 w-14 rounded-2xl" />
        <h1 className="text-2xl font-extrabold">Football Teams</h1>
        <p className="text-sm text-zinc-400">Admin login. Visitors can browse without logging in.</p>
      </div>
      {!authConfigured() && (
        <p className="mb-4 rounded-xl border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-200">
          Add <code>ADMIN_USERNAME</code> and <code>ADMIN_PASSWORD</code> to your <code>.env</code> file, then restart the app.
        </p>
      )}
      <LoginForm next={next ?? "/"} />
      <Link href="/" className="mt-4 text-center text-sm text-zinc-400 hover:text-white">
        ← Back to the site
      </Link>
    </div>
  );
}
