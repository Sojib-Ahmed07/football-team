import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Single-admin session: a signed cookie "username.expiry.signature".
 * No database needed. Changing ADMIN_USERNAME, ADMIN_PASSWORD or AUTH_SECRET
 * logs every device out.
 * (No "server-only" import: this file is also used by src/proxy.ts.)
 */

export const SESSION_COOKIE = "ft_session";
export const SESSION_DAYS = 30;

export function authConfigured() {
  return Boolean(process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD);
}

function secret() {
  const u = process.env.ADMIN_USERNAME ?? "";
  const p = process.env.ADMIN_PASSWORD ?? "";
  // AUTH_SECRET is optional; without it the key is derived from the credentials.
  return process.env.AUTH_SECRET || createHash("sha256").update(`football-team:${u}:${p}`).digest("hex");
}

function sign(data: string) {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

function safeEqual(a: string, b: string) {
  // Hash first so lengths always match and timing reveals nothing.
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function createSessionToken(now = Date.now()) {
  const user = Buffer.from(process.env.ADMIN_USERNAME ?? "").toString("base64url");
  const exp = now + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const data = `${user}.${exp}`;
  return `${data}.${sign(data)}`;
}

export function verifySessionToken(token: string | undefined | null, now = Date.now()) {
  if (!token || !authConfigured()) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [user, exp, sig] = parts;
  if (!safeEqual(sig, sign(`${user}.${exp}`))) return false;
  if (!(Number(exp) > now)) return false;
  return Buffer.from(user, "base64url").toString() === process.env.ADMIN_USERNAME;
}

export function checkCredentials(username: string, password: string) {
  if (!authConfigured()) return false;
  // Evaluate both so a wrong username takes as long as a wrong password.
  const u = safeEqual(username, process.env.ADMIN_USERNAME!);
  const p = safeEqual(password, process.env.ADMIN_PASSWORD!);
  return u && p;
}
