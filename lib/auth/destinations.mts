import { FIRST_DAY, LAST_DAY } from "../calendar/days.mts";

export function isCardDay(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d?$/.test(value) &&
    Number(value) >= FIRST_DAY && Number(value) <= LAST_DAY;
}

export function returnPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  const card = value.match(/^\/tarjetas\/(\d+)$/);
  if (isCardDay(card?.[1])) return `/tarjetas/${card[1]}`;
  const notice = value.match(/^\/\?tarjeta=(\d+)(?:#aviso-tarjeta)?$/);
  return isCardDay(notice?.[1]) ? `/?tarjeta=${notice[1]}#aviso-tarjeta` : "/";
}

export function accessPath(next: unknown, notice?: "cancelado" | "error" | "no-disponible") {
  const params = new URLSearchParams({ volver: returnPath(next) });
  if (notice) params.set("aviso", notice);
  return `/acceso?${params}`;
}
