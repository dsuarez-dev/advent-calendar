import "server-only";

export function useDemoCalendar() {
  return process.env.NODE_ENV === "development" &&
    !Object.keys(process.env).some((name) => name.startsWith("ADVENT_AUTH_"));
}

function httpsUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new Error("Se requiere una URL HTTPS válida.");
  }
  return url;
}

export function authSettings() {
  const { ADVENT_AUTH_ORIGIN, ADVENT_AUTH_CLIENT_ID,
    ADVENT_AUTH_CLIENT_SECRET, ADVENT_AUTH_SESSION_KEY,
    UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN } = process.env;

  if (!ADVENT_AUTH_ORIGIN || !ADVENT_AUTH_CLIENT_ID ||
      !ADVENT_AUTH_CLIENT_SECRET || !ADVENT_AUTH_SESSION_KEY ||
      !UPSTASH_REDIS_REST_URL || !UPSTASH_REDIS_REST_TOKEN?.trim()) {
    throw new Error("Falta configuración de inicio de sesión.");
  }
  const originUrl = httpsUrl(ADVENT_AUTH_ORIGIN);
  const redisUrl = httpsUrl(UPSTASH_REDIS_REST_URL);
  const sessionKey = Buffer.from(ADVENT_AUTH_SESSION_KEY, "base64url");
  if (originUrl.pathname !== "/" || redisUrl.pathname !== "/" || sessionKey.length !== 32 ||
      sessionKey.toString("base64url") !== ADVENT_AUTH_SESSION_KEY) {
    throw new Error("La configuración de inicio de sesión no es válida.");
  }

  return {
    origin: originUrl.origin,
    clientId: ADVENT_AUTH_CLIENT_ID,
    clientSecret: ADVENT_AUTH_CLIENT_SECRET,
    sessionKey,
    callback: new URL("/auth/retorno", originUrl),
    redis: { url: redisUrl, token: UPSTASH_REDIS_REST_TOKEN.trim() },
  };
}
