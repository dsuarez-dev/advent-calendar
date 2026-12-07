import sample from "../../calendars.example.json";
import { parseCalendarConfig } from "./config.mts";
import { getCalendarDays } from "./days.mts";

const [calendar] = parseCalendarConfig(JSON.stringify(sample));

export function getDemoCalendar() {
  return { calendar, days: getCalendarDays(calendar.year, new Date()) };
}

export function hasDemoPrizeImage(calendarId: string, filename: string) {
  return calendarId === calendar.id && calendar.prizes.some(({ image }) => image?.file === filename);
}
