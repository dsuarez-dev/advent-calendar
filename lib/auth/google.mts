export const GOOGLE_ISSUER = "https://accounts.google.com";

type GoogleClaims = {
  sub?: unknown;
  email?: unknown;
  email_verified?: unknown;
  hd?: unknown;
};

export function googleIdentity(claims: GoogleClaims | undefined) {
  if (typeof claims?.sub !== "string" || !claims.sub ||
      typeof claims.email !== "string" || claims.email_verified !== true) return;

  const email = claims.email.trim().toLowerCase();
  if (!email) return;

  // Google es autoritativo para Gmail y para cuentas gestionadas en Workspace.
  const hostedDomain = typeof claims.hd === "string" && claims.hd.trim();
  if (!email.endsWith("@gmail.com") && !hostedDomain) return;

  return { subject: claims.sub, email };
}
