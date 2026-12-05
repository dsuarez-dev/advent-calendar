"use server";

import { redirect } from "next/navigation";
import { clearSession } from "../../lib/auth/session";
import { reportFailure } from "../../lib/diagnostics";

export async function signOut() {
  try {
    await clearSession();
  } catch {
    reportFailure("session-write");
    redirect("/acceso?aviso=cierre-error");
  }
  redirect("/acceso");
}
