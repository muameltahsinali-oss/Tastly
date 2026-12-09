import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Cashier PIN hashing and signed POS session tokens (pure, unit tested).
 * PIN: 4–8 digits, hashed with scrypt + per-PIN salt. Session: HMAC-SHA256 signed
 * payload { s: staffId, r: restaurantId, e: expiry (unix seconds) }.
 */

export const PIN_PATTERN = /^[0-9]{4,8}$/;
const SCRYPT_KEYLEN = 32;

export function hashPin(pin: string): string {
  if (!PIN_PATTERN.test(pin)) throw new Error("invalid_pin");
  const salt = randomBytes(16);
  const hash = scryptSync(pin, salt, SCRYPT_KEYLEN, { N: 16384, r: 8, p: 1 });
  return `s1$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const [version, saltB64, hashB64] = stored.split("$");
  if (version !== "s1" || !saltB64 || !hashB64 || !PIN_PATTERN.test(pin)) return false;
  const expected = Buffer.from(hashB64, "base64url");
  const actual = scryptSync(pin, Buffer.from(saltB64, "base64url"), expected.length, { N: 16384, r: 8, p: 1 });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export type PosSession = { s: string; r: string; e: number };

export function signPosSession(session: PosSession, secret: string): string {
  const body = Buffer.from(JSON.stringify(session)).toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyPosSession(token: string | undefined, secret: string, now = Date.now()): PosSession | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret).update(body).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as PosSession;
    if (typeof parsed.s !== "string" || typeof parsed.r !== "string" || typeof parsed.e !== "number") return null;
    if (parsed.e * 1000 < now) return null;
    return parsed;
  } catch {
    return null;
  }
}
