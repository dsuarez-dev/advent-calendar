import "server-only";
import * as oidc from "openid-client";
import { NextResponse } from "next/server";
import { GOOGLE_ISSUER } from "./google.mts";
import { authSettings } from "./settings";

export function discoverGoogle(settings: ReturnType<typeof authSettings>) {
  return oidc.discovery(
    new URL(GOOGLE_ISSUER),
    settings.clientId,
    undefined,
    oidc.ClientSecretPost(settings.clientSecret),
    { execute: [oidc.enableNonRepudiationChecks] },
  );
}

export function authRedirect(destination: URL | string, origin: string) {
  return NextResponse.redirect(new URL(destination, origin), {
    status: 303,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
