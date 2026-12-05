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
import { reportFailure } from "../diagnostics";

async function loadCalendars() {
  const source = process.env.ADVENT_CALENDARS_JSON ??
    (process.env.NODE_ENV === "development"
      ? await readFile(join(process.cwd(), "calendars.local.json"), "utf8")
      : "");
  return parseCalendarConfig(source);
}

type CalendarAccess =
  | { status: "allowed"; calendar: Calendar; days: ReturnType<typeof getCalendarDays>; isDemo: boolean }
  | { status: "anonymous" | "denied" | "unavailable" };

export async function getCalendarAccess(calendarId?: string): Promise<CalendarAccess> {
  const namedRoutesEnabled = process.env.ADVENT_ENABLE_TEST_CALENDARS === "true" &&
    process.env.VERCEL_ENV !== "production" &&
    (process.env.NODE_ENV === "development" || process.env.VERCEL_ENV === "preview");
  if (calendarId !== undefined && !namedRoutesEnabled) return { status: "denied" };

  if (useDemoCalendar()) {
    if (calendarId !== undefined) return { status: "denied" };
    const demo = getDemoCalendar();
    return { status: "allowed", ...demo, isDemo: true };
  }

  try {
    authSettings();
  } catch {
    reportFailure("auth-settings");
    return { status: "unavailable" };
  }

  let session;
  try {
    session = await readSession();
  } catch {
    reportFailure("session-check");
    return { status: "unavailable" };
  }
  if (!session) return { status: "anonymous" };

  let calendars;
  try {
    // Relee la invitación en cada petición para que una sesión no conserve permisos revocados.
    calendars = await loadCalendars();
  } catch {
    reportFailure("calendar-config");
    return { status: "unavailable" };
  }
  const id = calendarId ?? process.env.ADVENT_CALENDAR_ID;
  const calendar = id ? calendars.find((entry) => entry.id === id)
    : calendars.length === 1 ? calendars[0] : undefined;
  if (!calendar && calendarId === undefined) {
    reportFailure("calendar-config");
    return { status: "unavailable" };
  }
  if (!calendar?.invitedEmails.includes(session.email)) return { status: "denied" };

  return { status: "allowed", calendar, days: getCalendarDays(calendar.year, new Date()), isDemo: false };
}

export async function getCalendarForRequest(next: string, calendarId?: string) {
  const access = await getCalendarAccess(calendarId);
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
