import * as oidc from "openid-client";
import { accessPath, returnPath } from "../../../lib/auth/destinations.mts";
import { authRedirect, discoverGoogle } from "../../../lib/auth/oidc";
import { cookieOptions, FLOW_COOKIE, FLOW_TTL, seal } from "../../../lib/auth/session";
import { authSettings } from "../../../lib/auth/settings";
import { logEvent } from "../../../lib/diagnostics";

export async function POST(request: Request) {
  const next = new URL(request.url).searchParams.get("volver");
  let settings;
  try {
    settings = authSettings();
  } catch {
    return new Response(null, {
      status: 303,
      headers: { Location: accessPath(next, "no-disponible"), "Cache-Control": "no-store" },
    });
  }

  if (request.headers.get("origin") !== settings.origin) {
    logEvent("warn", "oidc-start", { reason: "origin-mismatch", status: 403 });
    return new Response(null, { status: 403, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const provider = await discoverGoogle(settings);
    const verifier = oidc.randomPKCECodeVerifier();
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    const url = oidc.buildAuthorizationUrl(provider, {
      redirect_uri: settings.callback.href,
      scope: "openid email",
      prompt: "select_account",
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: "S256",
      state,
      nonce,
    });
    const flow = await seal({ verifier, state, nonce, next: returnPath(next) }, "oidc", FLOW_TTL);
    const response = authRedirect(url, settings.origin);
    response.cookies.set(FLOW_COOKIE, flow, { ...cookieOptions, maxAge: FLOW_TTL });
    logEvent("info", "oidc-start", { reason: "redirect-to-google" });
    return response;
  } catch {
    logEvent("error", "oidc-start", { reason: "initialization-failed" });
    return authRedirect(accessPath(next, "error"), settings.origin);
  }
}
