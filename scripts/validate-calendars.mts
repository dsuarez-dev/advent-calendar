import { readFile } from "node:fs/promises";
import { CalendarConfigError, parseCalendarConfig } from "../lib/calendar/config.mts";

const file = process.argv[2];

try {
  const source = file
    ? await readFile(file, "utf8")
    : process.env.ADVENT_CALENDARS_JSON ?? await readFile("calendars.local.json", "utf8");

  const calendars = parseCalendarConfig(source);
  console.log(`Configuración válida. Calendarios: ${calendars.length}.`);
} catch (error) {
  if (error instanceof CalendarConfigError) {
    console.error(error.message);
  } else {
    console.error("No se pudo leer la configuración. Usa ADVENT_CALENDARS_JSON o indica un archivo JSON.");
  }
  process.exitCode = 1;
}
