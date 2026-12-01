"use server";

import { redirect } from "next/navigation";
import { clearSession } from "../../lib/auth/session";

export async function signOut() {
  try {
    await clearSession();
  } catch {
    redirect("/acceso?aviso=cierre-error");
  }
  redirect("/acceso");
}
