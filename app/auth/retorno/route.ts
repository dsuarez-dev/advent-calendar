import { AuthorizationResponseError, authorizationCodeGrant } from "openid-client";
import { cookies } from "next/headers";
import { accessPath, returnPath } from "../../../lib/auth/destinations.mts";
import { googleIdentity } from "../../../lib/auth/google.mts";
import { authRedirect, discoverGoogle } from "../../../lib/auth/oidc";
import { cookieOptions, FLOW_COOKIE, startSession, unseal } from "../../../lib/auth/session";
import { SessionStoreError } from "../../../lib/auth/session-store.mts";
import { authSettings } from "../../../lib/auth/settings";
import { reportFailure } from "../../../lib/diagnostics";

export async function GET(request: Request) {
  let settings;
  try {
    settings = authSettings();
  } catch {
    reportFailure("auth-settings");
    return new Response(null, {
      status: 303,
      headers: { Location: accessPath("/", "no-disponible"), "Cache-Control": "no-store" },
    });
  }

  const store = await cookies();
  const flow = await unseal(store.get(FLOW_COOKIE)?.value, "oidc");
  const next = returnPath(flow?.next);
  const query = new URL(request.url).searchParams;

  if (typeof flow?.verifier !== "string" || typeof flow.state !== "string" ||
      typeof flow.nonce !== "string" || query.getAll("state").length !== 1 ||
      query.get("state") !== flow.state) {
    return authRedirect(accessPath(next, "error"), settings.origin);
  }

  store.set(FLOW_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  try {
    const provider = await discoverGoogle(settings);
    // Usa la URI registrada, incluso si Next.js recibe la petición mediante un proxy.
    const callback = settings.callback;
    callback.search = query.toString();
    const tokens = await authorizationCodeGrant(provider, callback, {
      pkceCodeVerifier: flow.verifier,
      expectedState: flow.state,
      expectedNonce: flow.nonce,
    });
    const identity = googleIdentity(tokens.claims());
    if (!identity) {
      return authRedirect("/acceso/denegado", settings.origin);
    }

    await startSession(identity.subject, identity.email);
    return authRedirect(next, settings.origin);
  } catch (error) {
    if (error instanceof SessionStoreError) {
      reportFailure("session-write");
      return authRedirect(accessPath(next, "no-disponible"), settings.origin);
    }
    const cancelled = error instanceof AuthorizationResponseError && error.error === "access_denied";
    if (!cancelled) reportFailure("oidc-return");
    return authRedirect(accessPath(next, cancelled ? "cancelado" : "error"), settings.origin);
  }
}
