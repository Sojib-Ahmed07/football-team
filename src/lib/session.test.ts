import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkCredentials, createSessionToken, verifySessionToken } from "./session";

describe("session", () => {
  const env = { ...process.env };
  beforeEach(() => {
    process.env.ADMIN_USERNAME = "admin";
    process.env.ADMIN_PASSWORD = "s3cret!";
    delete process.env.AUTH_SECRET;
  });
  afterEach(() => {
    process.env = { ...env };
  });

  it("checks credentials", () => {
    expect(checkCredentials("admin", "s3cret!")).toBe(true);
    expect(checkCredentials("admin", "wrong")).toBe(false);
    expect(checkCredentials("Admin", "s3cret!")).toBe(false);
    expect(checkCredentials("", "")).toBe(false);
  });

  it("accepts its own token and rejects tampering", () => {
    const t = createSessionToken();
    expect(verifySessionToken(t)).toBe(true);
    const [u, exp, sig] = t.split(".");
    expect(verifySessionToken(`${u}.${Number(exp) + 1000}.${sig}`)).toBe(false);
    expect(verifySessionToken(`${u}.${exp}.${sig.slice(0, -2)}xx`)).toBe(false);
    expect(verifySessionToken("garbage")).toBe(false);
    expect(verifySessionToken(undefined)).toBe(false);
  });

  it("expires", () => {
    const t = createSessionToken(Date.now() - 31 * 24 * 3600 * 1000);
    expect(verifySessionToken(t)).toBe(false);
  });

  it("logs everyone out when the password changes", () => {
    const t = createSessionToken();
    process.env.ADMIN_PASSWORD = "new-password";
    expect(verifySessionToken(t)).toBe(false);
  });

  it("fails closed when not configured", () => {
    const t = createSessionToken();
    delete process.env.ADMIN_PASSWORD;
    expect(verifySessionToken(t)).toBe(false);
    expect(checkCredentials("admin", "")).toBe(false);
  });
});
