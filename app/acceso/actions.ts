"use server";

import { redirect } from "next/navigation";
import { clearSession } from "../../lib/auth/session";
import { SessionStoreError } from "../../lib/auth/session-store.mts";
import { logEvent } from "../../lib/diagnostics";

export async function signOut() {
  try {
    await clearSession();
  } catch (error) {
    logEvent("error", "session-revoke", error instanceof SessionStoreError
      ? error.details : { reason: "unexpected" });
    redirect("/acceso?aviso=cierre-error");
  }
  logEvent("info", "session-revoke", { reason: "signed-out" });
  redirect("/acceso");
}
