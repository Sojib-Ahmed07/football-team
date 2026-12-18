import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySessionToken } from "./session";

export async function isLoggedIn() {
  return verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
}

/** For pages: show edit controls only when this is true. */
export const isAdmin = isLoggedIn;

/** Call at the top of every server action: the proxy alone is not enough. */
export async function requireAdmin() {
  if (!(await isLoggedIn())) redirect("/login");
}
