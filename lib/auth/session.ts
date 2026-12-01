import "server-only";
import { EncryptJWT, jwtDecrypt, type JWTPayload } from "jose";
import { cookies } from "next/headers";
import { GOOGLE_ISSUER } from "./google.mts";
import { authSettings } from "./settings";

const SESSION_COOKIE = "__Host-adviento-sesion";
export const FLOW_COOKIE = "__Host-adviento-acceso";
export const FLOW_TTL = 10 * 60;
const SESSION_TTL = 10 * 60;
export const cookieOptions = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;

export async function seal(payload: JWTPayload, audience: "oidc" | "session", ttl: number) {
  const { clientId, origin, sessionKey } = authSettings();
  const issuedAt = Math.floor(Date.now() / 1000);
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

export async function readSession() {
  const store = await cookies();
  const session = await unseal(store.get(SESSION_COOKIE)?.value, "session");
  if (typeof session?.sub === "string" && typeof session.email === "string") {
    return { subject: session.sub, email: session.email };
  }
}

export async function startSession(subject: string, email: string) {
  const store = await cookies();
  const value = await seal({ sub: subject, email }, "session", SESSION_TTL);
  store.set(SESSION_COOKIE, value, { ...cookieOptions, maxAge: SESSION_TTL });
}

export async function clearSession() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  store.set(FLOW_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}
