import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { redirect } from "next/navigation";
import { accessPath } from "../auth/destinations.mts";
import { readSession } from "../auth/session";
import { authSettings, useDemoCalendar } from "../auth/settings";
import { parseCalendarConfig } from "./config.mts";
import { getCalendarDays } from "./days.mts";
import { getDemoCalendar } from "./demo";

async function loadCalendar() {
  const source = process.env.ADVENT_CALENDARS_JSON ??
    (process.env.NODE_ENV === "development"
      ? await readFile(join(process.cwd(), "calendars.local.json"), "utf8")
      : "");
  const calendars = parseCalendarConfig(source);
  const id = process.env.ADVENT_CALENDAR_ID;
  const calendar = id
    ? calendars.find((entry) => entry.id === id)
    : calendars.length === 1 ? calendars[0] : undefined;
  if (!calendar) throw new Error("Falta seleccionar el calendario de la PoC.");
  return calendar;
}

export async function getCalendarForRequest(next: string) {
  if (useDemoCalendar()) {
    const demo = getDemoCalendar();
    return { ...demo, isDemo: true };
  }

  try {
    authSettings();
  } catch {
    redirect(accessPath(next, "no-disponible"));
  }

  let session;
  try {
    session = await readSession();
  } catch {
    redirect(accessPath(next, "no-disponible"));
  }
  if (!session) redirect(accessPath(next));

  let calendar;
  try {
    // Relee la invitación en cada petición para que una sesión no conserve permisos revocados.
    calendar = await loadCalendar();
  } catch {
    redirect(accessPath(next, "no-disponible"));
  }
  if (!calendar.invitedEmails.includes(session.email)) redirect("/acceso/denegado");

  return { calendar, days: getCalendarDays(calendar.year, new Date()), isDemo: false };
}
