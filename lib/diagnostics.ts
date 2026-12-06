import "server-only";

type FailureEvent =
  | "auth-settings" | "session-check" | "session-write" | "calendar-config"
  | "image-missing" | "image-read" | "oidc-start" | "oidc-return";

export function reportFailure(event: FailureEvent) {
  const environment = process.env.VERCEL_ENV === "preview" ? "preview" : process.env.NODE_ENV;
  console.error(JSON.stringify({ event, environment, at: new Date().toISOString() }));
}
