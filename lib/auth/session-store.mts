export type SessionStoreSettings = { url: URL; token: string };

export class SessionStoreError extends Error {
  readonly details: {
    reason: "http-error" | "timeout" | "connection-failed" | "invalid-response" | "command-rejected";
    status?: number;
  };

  constructor(details: SessionStoreError["details"]) {
    super("El almacén de sesiones no está disponible.");
    this.details = details;
  }
}

async function command(settings: SessionStoreSettings, args: (string | number)[]) {
  try {
    const response = await fetch(settings.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw new SessionStoreError({ reason: "http-error", status: response.status });
    const body = await response.json();
    if (body && typeof body === "object" && "error" in body) {
      throw new SessionStoreError({ reason: "command-rejected" });
    }
    if (!body || typeof body !== "object" || !("result" in body)) {
      throw new SessionStoreError({ reason: "invalid-response" });
    }
    return body.result as unknown;
  } catch (error) {
    if (error instanceof SessionStoreError) throw error;
    if (error instanceof SyntaxError) throw new SessionStoreError({ reason: "invalid-response" });
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new SessionStoreError({ reason: "timeout" });
    }
    throw new SessionStoreError({ reason: "connection-failed" });
  }
}

export async function registerSession(settings: SessionStoreSettings, id: string, expiresAt: number) {
  const result = await command(settings, ["SET", `adviento:sesion:${id}`, "1", "EXAT", expiresAt, "NX"]);
  if (result !== "OK") throw new SessionStoreError({ reason: "invalid-response" });
}

export async function isActiveSession(settings: SessionStoreSettings, id: string) {
  // SET va al primario. XX evita recrear la clave y KEEPTTL conserva la caducidad original.
  const result = await command(settings, ["SET", `adviento:sesion:${id}`, "1", "XX", "KEEPTTL"]);
  if (result !== "OK" && result !== null) throw new SessionStoreError({ reason: "invalid-response" });
  return result === "OK";
}

export async function revokeSession(settings: SessionStoreSettings, id: string) {
  const result = await command(settings, ["DEL", `adviento:sesion:${id}`]);
  if (result !== 0 && result !== 1) throw new SessionStoreError({ reason: "invalid-response" });
}
