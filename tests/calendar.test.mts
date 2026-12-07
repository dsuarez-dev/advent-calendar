import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseCalendarConfig } from "../lib/calendar/config.mts";
import { getCalendarDays } from "../lib/calendar/days.mts";

const sample = readFileSync(new URL("../calendars.example.json", import.meta.url), "utf8");

test("permite dos calendarios independientes con el mismo año", () => {
  const [first] = parseCalendarConfig(sample);
  const second = {
    ...first,
    id: "otro-calendario",
    name: "Otro nombre",
    invitedEmails: ["OTRO@example.com"],
    prizes: first.prizes.map((prize) => ({ ...prize, title: "Otro premio" })),
  };
  const calendars = parseCalendarConfig(JSON.stringify([first, second]));

  assert.equal(calendars.length, 2);
  assert.notEqual(calendars[0].name, calendars[1].name);
  assert.notEqual(calendars[0].prizes[0].title, calendars[1].prizes[0].title);
  assert.deepEqual(calendars[1].invitedEmails, ["otro@example.com"]);
  assert.throws(() => parseCalendarConfig(JSON.stringify([first, first])), /calendars\.id/);
});

test("rechaza calendarios incompletos, fechas de apertura manuales y datos inválidos", () => {
  const [valid] = parseCalendarConfig(sample);

  assert.throws(() => parseCalendarConfig(JSON.stringify([{ ...valid, name: " " }])), /\.name/);
  assert.throws(
    () => parseCalendarConfig(JSON.stringify([{ ...valid, invitedEmails: ["sin-arroba"] }])),
    /\.invitedEmails\[0\]/,
  );
  assert.throws(() => parseCalendarConfig(JSON.stringify([{ ...valid, prizes: valid.prizes.slice(1) }])), /\.prizes/);
  assert.throws(
    () => parseCalendarConfig(JSON.stringify([{ ...valid, prizes: [valid.prizes[1], ...valid.prizes.slice(1)] }])),
    /\.prizes\.day/,
  );
  for (const [field, data, message] of [
    ["opensOn", "2026-12-05", /campos desconocidos/],
    ["link", "javascript:void(0)", /\.link/],
  ] as const) {
    const prizes = [{ ...valid.prizes[0], [field]: data }, ...valid.prizes.slice(1)];
    assert.throws(() => parseCalendarConfig(JSON.stringify([{ ...valid, prizes }])), message);
  }
  assert.throws(() => parseCalendarConfig('{ "privado": '), /^Error: Configuración: el JSON no es válido\.$/);
});

test("valida la imagen privada de un premio y rechaza rutas externas", () => {
  const [calendar] = parseCalendarConfig(sample);
  const withImage = (image: unknown) => JSON.stringify([{
    ...calendar, prizes: [{ ...calendar.prizes[0], image }, ...calendar.prizes.slice(1)],
  }]);

  const image = { file: "premio-1.webp", alt: "Ilustración del premio" };
  assert.deepEqual(parseCalendarConfig(withImage(image))[0].prizes[0].image, image);
  for (const file of ["../premio.png", "dias/premio.jpg", "https://example.com/p.png", "premio.svg", "premio.png?x=1"]) {
    assert.throws(() => parseCalendarConfig(withImage({ ...image, file })), /\.image\.file/);
  }
  assert.throws(() => parseCalendarConfig(withImage({ ...image, alt: " " })), /\.image\.alt/);
});

test("valida la personalización opcional y conserva los catálogos anteriores", () => {
  const [calendar] = parseCalendarConfig(sample);
  const config = (appearance: unknown) => JSON.stringify([{ ...calendar, appearance }]);
  assert.equal(parseCalendarConfig(config(undefined))[0].appearance, undefined);

  const appearance = {
    theme: "noche-de-invierno",
    dedication: "Para las tardes de diciembre",
    cover: { file: "montana.webp", alt: "Refugio de montaña" },
  };
  assert.deepEqual(parseCalendarConfig(config(appearance))[0].appearance, appearance);
  assert.throws(() => parseCalendarConfig(config({ theme: "otro" })), /\.appearance\.theme/);
  assert.throws(() => parseCalendarConfig(config({ dedication: " " })), /\.appearance\.dedication/);
  assert.throws(() => parseCalendarConfig(config({ cover: { ...appearance.cover, file: "../montana.webp" } })), /\.appearance\.cover\.file/);
});

test("mantiene un orden mezclado y abre exactamente una tarjeta en cada medianoche de Madrid", () => {
  const start = getCalendarDays(2026, new Date("2026-11-30T22:59:59Z"));
  const days = start.map(({ day }) => day);
  const ordered = Array.from({ length: 24 }, (_, index) => index + 1);
  assert.deepEqual([...days].sort((a, b) => a - b), ordered);
  assert.notDeepEqual(days, ordered);
  assert(start.every(({ isUnlocked }) => !isUnlocked));
  assert(start.every(({ isToday }) => !isToday));

  for (const day of ordered) {
    const opening = Date.UTC(2026, 11, day - 1, 23);
    const before = getCalendarDays(2026, new Date(opening - 1));
    const after = getCalendarDays(2026, new Date(opening));
    assert.equal(before.filter(({ isUnlocked }) => isUnlocked).length, day - 1);
    assert.equal(after.filter(({ isUnlocked }) => isUnlocked).length, day);
    assert.deepEqual(after.filter(({ isToday }) => isToday).map((card) => card.day), [day]);
    assert.deepEqual(after.map((card) => card.day), days);
    assert.equal(after.find((card) => card.day === day)?.opensOn, `2026-12-${String(day).padStart(2, "0")}`);
  }

  const nextYear = getCalendarDays(2026, new Date("2027-01-01T00:00:00Z"));
  assert(nextYear.every(({ isUnlocked }) => isUnlocked));
  assert(nextYear.every(({ isToday }) => !isToday));
});
