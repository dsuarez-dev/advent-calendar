import sample from "../../calendars.example.json";
import { getCalendarDays } from "./days.mts";

export function getDemoCalendar() {
  const [calendar] = sample;
  return { calendar, days: getCalendarDays(calendar.year, new Date()) };
}
