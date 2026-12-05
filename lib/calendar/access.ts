import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { redirect } from "next/navigation";
import { accessPath } from "../auth/destinations.mts";
import { readSession } from "../auth/session";
import { authSettings, useDemoCalendar } from "../auth/settings";
import { parseCalendarConfig, type Calendar } from "./config.mts";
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

type CalendarAccess =
  | { status: "allowed"; calendar: Calendar; days: ReturnType<typeof getCalendarDays>; isDemo: boolean }
  | { status: "anonymous" | "denied" | "unavailable" };

export async function getCalendarAccess(): Promise<CalendarAccess> {
  if (useDemoCalendar()) {
    const demo = getDemoCalendar();
    return { status: "allowed", ...demo, isDemo: true };
  }

  let session;
  try {
    authSettings();
    session = await readSession();
  } catch {
    return { status: "unavailable" };
  }
  if (!session) return { status: "anonymous" };

  let calendar;
  try {
    // Relee la invitación en cada petición para que una sesión no conserve permisos revocados.
    calendar = await loadCalendar();
  } catch {
    return { status: "unavailable" };
  }
  if (!calendar.invitedEmails.includes(session.email)) return { status: "denied" };

  return { status: "allowed", calendar, days: getCalendarDays(calendar.year, new Date()), isDemo: false };
}

export async function getCalendarForRequest(next: string) {
  const access = await getCalendarAccess();
  switch (access.status) {
    case "allowed":
      return access;
    case "denied":
      redirect("/acceso/denegado");
    case "anonymous":
      redirect(accessPath(next));
    case "unavailable":
      redirect(accessPath(next, "no-disponible"));
  }
}
