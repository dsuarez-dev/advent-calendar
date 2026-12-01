import sample from "../../calendars.example.json";
import { getCalendarDays } from "./days.mts";

export function getDemoCalendar() {
  if (process.env.NODE_ENV !== "development") return;

  const [calendar] = sample;
  return { calendar, days: getCalendarDays(calendar.year, new Date()) };
}
