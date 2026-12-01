export type SessionStoreSettings = { url: URL; token: string };

export class SessionStoreError extends Error {
  constructor() {
    super("El almacén de sesiones no está disponible.");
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
    if (!response.ok) throw new SessionStoreError();
    const body = await response.json();
    if (!body || typeof body !== "object" || "error" in body || !("result" in body)) {
      throw new SessionStoreError();
    }
    return body.result as unknown;
  } catch {
    // Los mensajes del proveedor pueden contener datos de la petición.
    throw new SessionStoreError();
  }
}

export async function registerSession(settings: SessionStoreSettings, id: string, expiresAt: number) {
  const result = await command(settings, ["SET", `adviento:sesion:${id}`, "1", "EXAT", expiresAt, "NX"]);
  if (result !== "OK") throw new SessionStoreError();
}

export async function isActiveSession(settings: SessionStoreSettings, id: string) {
  // SET va al primario. XX evita recrear la clave y KEEPTTL conserva la caducidad original.
  const result = await command(settings, ["SET", `adviento:sesion:${id}`, "1", "XX", "KEEPTTL"]);
  if (result !== "OK" && result !== null) throw new SessionStoreError();
  return result === "OK";
}

export async function revokeSession(settings: SessionStoreSettings, id: string) {
  const result = await command(settings, ["DEL", `adviento:sesion:${id}`]);
  if (result !== 0 && result !== 1) throw new SessionStoreError();
}
