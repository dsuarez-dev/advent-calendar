import "server-only";
import { randomUUID } from "node:crypto";
import { EncryptJWT, jwtDecrypt, type JWTPayload } from "jose";
import { cookies } from "next/headers";
import { logEvent } from "../diagnostics";
import { GOOGLE_ISSUER } from "./google.mts";
import { isActiveSession, registerSession, revokeSession } from "./session-store.mts";
import { authSettings } from "./settings";

const SESSION_COOKIE = "__Host-adviento-sesion";
export const FLOW_COOKIE = "__Host-adviento-acceso";
export const FLOW_TTL = 10 * 60;
const SESSION_TTL = 10 * 60;
export const cookieOptions = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;

export async function seal(
  payload: JWTPayload,
  audience: "oidc" | "session",
  ttl: number,
  issuedAt = Math.floor(Date.now() / 1000),
) {
  const { clientId, origin, sessionKey } = authSettings();
  return new EncryptJWT(payload)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuer(GOOGLE_ISSUER)
    .setAudience(`${origin}/${audience}/${clientId}`)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + ttl)
    .encrypt(sessionKey);
}

export async function unseal(value: string | undefined, audience: "oidc" | "session") {
  if (!value) return;
  const { clientId, origin, sessionKey } = authSettings();
  try {
    const { payload } = await jwtDecrypt(value, sessionKey, {
      keyManagementAlgorithms: ["dir"],
      contentEncryptionAlgorithms: ["A256GCM"],
      issuer: GOOGLE_ISSUER,
      audience: `${origin}/${audience}/${clientId}`,
      requiredClaims: ["exp"],
      maxTokenAge: audience === "session" ? SESSION_TTL : undefined,
    });
    return payload;
  } catch {
    // Las cookies caducadas o alteradas se tratan como una sesión ausente.
  }
}

export async function readSessionCookie() {
  const store = await cookies();
  const cookie = store.get(SESSION_COOKIE)?.value;
  if (!cookie) return;
  const session = await unseal(cookie, "session");
  if (typeof session?.jti === "string" && typeof session.sub === "string" &&
      typeof session.email === "string" && typeof session.exp === "number") {
    return { id: session.jti, subject: session.sub, email: session.email, expiresAt: session.exp };
  }
  logEvent("info", "session-check", { reason: "cookie-expired-or-invalid" });
}

export async function readSession() {
  const session = await readSessionCookie();
  if (!session) return;
  if (await isActiveSession(authSettings().redis, session.id) && Date.now() < session.expiresAt * 1000) {
    return session;
  }
  logEvent("info", "session-check", { reason: "session-inactive" });
}

export async function startSession(subject: string, email: string) {
  const store = await cookies();
  const id = randomUUID();
  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + SESSION_TTL;
  const value = await seal({ sub: subject, email, jti: id }, "session", SESSION_TTL, issuedAt);
  await registerSession(authSettings().redis, id, expiresAt);
  store.set(SESSION_COOKIE, value, { ...cookieOptions, expires: new Date(expiresAt * 1000) });
}

export async function clearSession() {
  const store = await cookies();
  const session = await readSessionCookie();
  if (session) await revokeSession(authSettings().redis, session.id);
  store.set(SESSION_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  store.set(FLOW_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}
