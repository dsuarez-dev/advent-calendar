export const OPENING_TIME_ZONE = "Europe/Madrid";

const boardOrder = [
  17, 3, 21, 8, 14, 1, 23, 11, 5, 19, 9, 24,
  2, 16, 7, 22, 12, 4, 20, 10, 15, 6, 18, 13,
];

export const FIRST_DAY = 1;
export const LAST_DAY = 24;

const madridDate = new Intl.DateTimeFormat("en", {
  timeZone: OPENING_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const spanishDate = new Intl.DateTimeFormat("es-ES", {
  timeZone: "UTC",
  dateStyle: "long",
});

export function formatCalendarDate(isoDate: string) {
  return spanishDate.format(new Date(`${isoDate}T00:00:00Z`));
}

export function getCalendarDays(year: number, now: Date) {
  const { year: currentYear, month, day } = Object.fromEntries(
    madridDate.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  const today = `${currentYear.padStart(4, "0")}-${month}-${day}`;

  return boardOrder.map((number) => {
    const opensOn = `${year}-12-${String(number).padStart(2, "0")}`;
    return { day: number, opensOn, isUnlocked: today >= opensOn, isToday: today === opensOn };
  });
}
