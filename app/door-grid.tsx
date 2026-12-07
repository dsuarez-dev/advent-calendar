"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { calendarPaths } from "../lib/auth/destinations.mts";
import { formatCalendarDate, getCalendarDays } from "../lib/calendar/days.mts";

type Day = ReturnType<typeof getCalendarDays>[number];

export function DoorGrid({ days, year, calendarId, initialNotice }: {
  days: Day[];
  year: number;
  calendarId?: string;
  initialNotice?: number;
}) {
  const paths = calendarPaths(calendarId);
  const [notice, setNotice] = useState(initialNotice);
  const selected = days.find(({ day }) => day === notice);
  const popup = useRef<HTMLElement>(null);

  const dismiss = useCallback(() => {
    if (window.location.search && initialNotice) {
      window.location.replace(paths.board + "#tarjeta-" + notice);
      return;
    }
    setNotice(undefined);
    document.getElementById("tarjeta-" + notice)?.focus({ preventScroll: true });
  }, [initialNotice, notice, paths.board]);

  useEffect(() => {
    if (!notice) return;
    popup.current?.focus({ preventScroll: true });

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") dismiss();
    }
    function onNavigate() { setNotice(undefined); }
    window.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", onNavigate);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("hashchange", onNavigate);
    };
  }, [notice, dismiss]);

  function selectDoor(event: MouseEvent<HTMLAnchorElement>, card: Day) {
    if (card.isUnlocked || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
    // Un tablero abierto antes de medianoche debe volver al servidor al desbloquearse la puerta.
    if (getCalendarDays(year, new Date()).find(({ day }) => day === card.day)?.isUnlocked) return;
    event.preventDefault();
    setNotice(card.day);
    if (notice === card.day) popup.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <ul className="tiles">
        {days.map((card) => {
          const { day, isToday, isUnlocked } = card;
          const status = isToday ? "Hoy" : isUnlocked ? "Disponible" : "Bloqueada";
          return (
            <li key={day}>
              <a id={`tarjeta-${day}`} className={isUnlocked ? "tile tile-open" : "tile"}
                href={isUnlocked ? paths.card(day) : paths.notice(day)}
                data-christmas-eve={day === 24 || undefined}
                aria-label={`Tarjeta ${day}${day === 24 ? ", Nochebuena" : ""}, ${status.toLowerCase()}`}
                aria-current={isToday ? "date" : undefined}
                onClick={(event) => selectDoor(event, card)}>
                <span className="tile-number">{day}{day === 24 && <span className="eve-star" aria-hidden="true">✷</span>}</span>
                {day === 24 && <span className="tile-occasion">Nochebuena</span>}
                <span className="tile-status">
                  {!isUnlocked && <span className="tile-lock" aria-hidden="true" />}
                  {status}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      {selected && (
        <aside key={selected.day} id="aviso-tarjeta" role="dialog" className="lock-notice" ref={popup}
          tabIndex={-1} aria-labelledby="fecha-apertura">
          <p id="fecha-apertura">Se abre el <time dateTime={selected.opensOn + "T00:00+01:00"}>
            {formatCalendarDate(selected.opensOn) + " a las 00:00"}
          </time> (hora peninsular española).</p>
          <a className="notice-close" aria-label="Cerrar aviso" href={paths.board + "#tarjeta-" + selected.day}
            onClick={(event) => {
              event.preventDefault();
              dismiss();
            }}>×</a>
        </aside>
      )}
    </>
  );
}
