"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_DAYS, authConfigured, checkCredentials, createSessionToken } from "@/lib/session";

export type LoginState = { error?: string; username?: string };

// Small per-instance brake on password guessing.
const failures = new Map<string, { count: number; until: number }>();
const MAX_TRIES = 8;
const LOCK_MS = 10 * 60 * 1000;

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/login") ? n : "/";
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!authConfigured()) {
    return { error: "Login isn't set up. Add ADMIN_USERNAME and ADMIN_PASSWORD to .env and restart." };
  }
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const f = failures.get(ip);
  if (f && f.until > Date.now()) {
    return { error: "Too many wrong attempts. Try again in a few minutes.", username: String(formData.get("username") ?? "") };
  }

  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");

  if (!checkCredentials(username, password)) {
    const count = (f && f.until > Date.now() ? f.count : f?.count ?? 0) + 1;
    failures.set(ip, { count, until: count >= MAX_TRIES ? Date.now() + LOCK_MS : 0 });
    await new Promise((r) => setTimeout(r, 600));
    return { error: "Wrong username or password.", username };
  }

  failures.delete(ip);
  (await cookies()).set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
