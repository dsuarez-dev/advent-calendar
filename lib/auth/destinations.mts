import { FIRST_DAY, LAST_DAY } from "../calendar/days.mts";

export function isCardDay(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d?$/.test(value) &&
    Number(value) >= FIRST_DAY && Number(value) <= LAST_DAY;
}

export function calendarPaths(id?: string) {
  const prefix = id === undefined ? "" : `/calendarios/${encodeURIComponent(id)}`;
  const board = prefix || "/";
  return {
    board,
    cover: `${prefix}/portada`,
    card: (day: string | number) => `${prefix}/tarjetas/${encodeURIComponent(day)}`,
    notice: (day: string | number) => `${board}?tarjeta=${encodeURIComponent(day)}#aviso-tarjeta`,
  };
}

export function returnPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  const named = value.match(/^\/calendarios\/([a-z0-9]+(?:-[a-z0-9]+)*)(?=\/|\?|$)/);
  const paths = calendarPaths(named?.[1]);
  const suffix = named ? value.slice(named[0].length) : value;
  if (named && (suffix === "" || suffix === "/")) return paths.board;
  const card = suffix.match(/^\/tarjetas\/(\d+)$/);
  if (isCardDay(card?.[1])) return paths.card(card[1]);
  const relative = named && suffix.startsWith("?") ? `/${suffix}` : suffix;
  const notice = relative.match(/^\/\?tarjeta=(\d+)(?:#aviso-tarjeta)?$/);
  return isCardDay(notice?.[1]) ? paths.notice(notice[1]) : "/";
}

export function accessPath(next: unknown, notice?: "cancelado" | "error" | "no-disponible") {
  const params = new URLSearchParams({ volver: returnPath(next) });
  if (notice) params.set("aviso", notice);
  return `/acceso?${params}`;
}
