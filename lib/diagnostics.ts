import "server-only";

type Event =
  | "auth-settings" | "oidc-start" | "oidc-return"
  | "session-check" | "session-write" | "session-revoke"
  | "calendar-config" | "calendar-access" | "calendar-board" | "card-detail"
  | "image-missing" | "image-read"
  | "request-error";

export function logEvent(
  level: "info" | "warn" | "error",
  event: Event,
  details: {
    reason?: string;
    variable?: string;
    status?: number;
    route?: string;
    day?: number;
    availableCards?: number;
    imageKind?: "prize" | "cover";
  } = {},
) {
  const environment = process.env.VERCEL_ENV ?? process.env.NODE_ENV;
  console[level](JSON.stringify({ level, event, ...details, environment, at: new Date().toISOString() }));
}
