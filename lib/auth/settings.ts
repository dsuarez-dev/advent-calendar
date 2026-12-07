import "server-only";
import { logEvent } from "../diagnostics";

export function useDemoCalendar() {
  return process.env.NODE_ENV === "development" &&
    !Object.keys(process.env).some((name) => name.startsWith("ADVENT_AUTH_"));
}

function invalidSetting(variable: string, reason: "missing" | "invalid"): never {
  logEvent("error", "auth-settings", { variable, reason });
  throw new Error("La configuración de inicio de sesión no es válida.");
}

function requiredSetting(variable: string) {
  const value = process.env[variable];
  if (!value?.trim()) return invalidSetting(variable, "missing");
  return value;
}

function httpsUrl(variable: string) {
  const value = requiredSetting(variable);
  if (!URL.canParse(value)) return invalidSetting(variable, "invalid");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.pathname !== "/" ||
      url.username || url.password || url.search || url.hash) {
    return invalidSetting(variable, "invalid");
  }
  return url;
}

export function authSettings() {
  const originUrl = httpsUrl("ADVENT_AUTH_ORIGIN");
  const clientId = requiredSetting("ADVENT_AUTH_CLIENT_ID");
  const clientSecret = requiredSetting("ADVENT_AUTH_CLIENT_SECRET");
  const encodedSessionKey = requiredSetting("ADVENT_AUTH_SESSION_KEY");
  const sessionKey = Buffer.from(encodedSessionKey, "base64url");
  if (sessionKey.length !== 32 || sessionKey.toString("base64url") !== encodedSessionKey) {
    return invalidSetting("ADVENT_AUTH_SESSION_KEY", "invalid");
  }
  const redisUrl = httpsUrl("UPSTASH_REDIS_REST_URL");
  const redisToken = requiredSetting("UPSTASH_REDIS_REST_TOKEN").trim();

  return {
    origin: originUrl.origin,
    clientId,
    clientSecret,
    sessionKey,
    callback: new URL("/auth/retorno", originUrl),
    redis: { url: redisUrl, token: redisToken },
  };
}
