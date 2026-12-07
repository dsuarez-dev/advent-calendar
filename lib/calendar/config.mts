import { FIRST_DAY, LAST_DAY } from "./days.mts";
import { prizeImageContentType } from "./image-format.mts";

type CalendarImage = {
  file: string;
  alt: string;
};

export type Prize = {
  day: number;
  title: string;
  description: string;
  link?: string;
  instructions?: string;
  image?: CalendarImage;
};

type CalendarAppearance = {
  theme?: "bosque-navideno" | "noche-de-invierno";
  dedication?: string;
  cover?: CalendarImage;
};

export type Calendar = {
  id: string;
  name: string;
  year: number;
  invitedEmails: string[];
  prizes: Prize[];
  appearance?: CalendarAppearance;
};

export class CalendarConfigError extends Error {}

function invalid(path: string, reason: string): never {
  throw new CalendarConfigError(`${path}: ${reason}.`);
}

function record(input: unknown, path: string, fields: string[]) {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    invalid(path, "debe ser un objeto");
  }
  if (Object.keys(input).some((key) => !fields.includes(key))) {
    invalid(path, "contiene campos desconocidos");
  }
  return input as Record<string, unknown>;
}

function list(input: unknown, path: string): unknown[] {
  if (!Array.isArray(input)) invalid(path, "debe ser una lista");
  return input;
}

function requiredText(input: unknown, path: string): string {
  if (typeof input !== "string" || !input.trim()) invalid(path, "debe contener texto");
  return input.trim();
}

function integer(input: unknown, min: number, max: number, path: string): number {
  if (typeof input !== "number" || !Number.isInteger(input) || input < min || input > max) {
    invalid(path, `debe ser un entero entre ${min} y ${max}`);
  }
  return input;
}

function unique<T>(values: readonly T[], path: string) {
  if (new Set(values).size !== values.length) invalid(path, "contiene valores duplicados");
}

function parseImage(input: unknown, path: string): CalendarImage {
  const image = record(input, path, ["file", "alt"]);
  const file = requiredText(image.file, `${path}.file`);
  if (!prizeImageContentType(file)) {
    invalid(`${path}.file`, "debe ser un nombre de archivo PNG, JPEG, WebP, AVIF o GIF sin directorios");
  }
  return { file, alt: requiredText(image.alt, `${path}.alt`) };
}

function parseAppearance(input: unknown, path: string): CalendarAppearance {
  const value = record(input, path, ["theme", "dedication", "cover"]);
  const appearance: CalendarAppearance = {};
  if (value.theme !== undefined) {
    if (value.theme !== "bosque-navideno" && value.theme !== "noche-de-invierno") {
      invalid(`${path}.theme`, "debe ser bosque-navideno o noche-de-invierno");
    }
    appearance.theme = value.theme;
  }
  if (value.dedication !== undefined) appearance.dedication = requiredText(value.dedication, `${path}.dedication`);
  if (value.cover !== undefined) appearance.cover = parseImage(value.cover, `${path}.cover`);
  return appearance;
}

function parsePrize(input: unknown, path: string): Prize {
  // Se admite expiresOn al leer catálogos anteriores y se descarta al construir el premio.
  const value = record(input, path, ["day", "title", "description", "link", "instructions", "expiresOn", "image"]);
  const prize: Prize = {
    day: integer(value.day, FIRST_DAY, LAST_DAY, `${path}.day`),
    title: requiredText(value.title, `${path}.title`),
    description: requiredText(value.description, `${path}.description`),
  };

  if (value.link !== undefined) {
    const link = requiredText(value.link, `${path}.link`);
    const url = URL.parse(link);
    if (!url || !["http:", "https:"].includes(url.protocol)) {
      invalid(`${path}.link`, "debe ser una URL HTTP o HTTPS absoluta");
    }
    prize.link = url.href;
  }

  if (value.instructions !== undefined) {
    prize.instructions = requiredText(value.instructions, `${path}.instructions`);
  }

  if (value.image !== undefined) {
    prize.image = parseImage(value.image, `${path}.image`);
  }

  return prize;
}

function parseCalendar(input: unknown, index: number): Calendar {
  const path = `calendars[${index}]`;
  const value = record(input, path, ["id", "name", "year", "invitedEmails", "prizes", "appearance"]);
  const id = requiredText(value.id, `${path}.id`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    invalid(`${path}.id`, "usa letras minúsculas, números y guiones entre palabras");
  }
  const name = requiredText(value.name, `${path}.name`);
  const year = integer(value.year, 1000, 9999, `${path}.year`);

  const invitedEmails = list(value.invitedEmails, `${path}.invitedEmails`).map((input, index) => {
    const emailPath = `${path}.invitedEmails[${index}]`;
    const email = requiredText(input, emailPath).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalid(emailPath, "debe ser un correo válido");
    return email;
  });
  unique(invitedEmails, `${path}.invitedEmails`);

  const entries = list(value.prizes, `${path}.prizes`);
  if (entries.length !== LAST_DAY - FIRST_DAY + 1) {
    invalid(`${path}.prizes`, `debe contener un premio por cada día del ${FIRST_DAY} al ${LAST_DAY}`);
  }
  const prizes = entries.map((entry, index) => parsePrize(entry, `${path}.prizes[${index}]`));
  unique(prizes.map(({ day }) => day), `${path}.prizes.day`);

  const calendar: Calendar = { id, name, year, invitedEmails, prizes };
  if (value.appearance !== undefined) calendar.appearance = parseAppearance(value.appearance, `${path}.appearance`);
  return calendar;
}

export function parseCalendarConfig(source: string): Calendar[] {
  let input: unknown;
  try {
    input = JSON.parse(source.replace(/^\uFEFF/, ""));
  } catch {
    invalid("Configuración", "el JSON no es válido");
  }

  const entries = list(input, "calendars");
  if (!entries.length) invalid("calendars", "debe contener al menos un calendario");
  const calendars = entries.map(parseCalendar);
  unique(calendars.map(({ id }) => id), "calendars.id");
  return calendars;
}
