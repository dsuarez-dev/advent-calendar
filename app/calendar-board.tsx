import { redirect } from "next/navigation";
import { calendarPaths, isCardDay } from "../lib/auth/destinations.mts";
import { getCalendarForRequest } from "../lib/calendar/access";
import { formatCalendarDate } from "../lib/calendar/days.mts";
import { logEvent } from "../lib/diagnostics";
import { SignOut } from "./acceso/sign-out";

export async function CalendarBoard({ calendarId, tarjeta }: { calendarId?: string; tarjeta?: string | string[] }) {
  const paths = calendarPaths(calendarId);
  const { calendar, days, isDemo } = await getCalendarForRequest(
    isCardDay(tarjeta) ? paths.notice(tarjeta) : paths.board, calendarId,
  );
  const linkedCard = days.find(({ day }) => String(day) === tarjeta);
  if (linkedCard?.isUnlocked) {
    logEvent("info", "calendar-board", { reason: "redirect-to-card", day: linkedCard.day });
    redirect(paths.card(linkedCard.day));
  }
  const available = days.filter(({ isUnlocked }) => isUnlocked).length;
  logEvent("info", "calendar-board", {
    reason: linkedCard ? "locked-card-notice" : "rendered",
    day: linkedCard?.day,
    availableCards: available,
  });

  return (
    <main className="calendar">
      <header className="masthead">
        <span className="brand">Adviento</span>
        {!isDemo && <SignOut />}
      </header>

      <section className="hero" aria-labelledby="calendar-name">
        <h1 id="calendar-name">{calendar.name}</h1>
      </section>

      <section className="board" aria-labelledby="board-title">
        <h2 id="board-title">Tarjetas</h2>
        {linkedCard && (
          <aside id="aviso-tarjeta" className="lock-notice" tabIndex={-1} aria-labelledby="lock-notice-title">
            <h3 id="lock-notice-title">La tarjeta {linkedCard.day} aún está bloqueada</h3>
            <p>
              Se abre el{" "}
              <time dateTime={`${linkedCard.opensOn}T00:00`}>
                {`${formatCalendarDate(linkedCard.opensOn)} a las 00:00`}
              </time>{" "}
              (hora peninsular española).
            </p>
            <a className="back-link" href={`${paths.board}#tarjeta-${linkedCard.day}`}>Cerrar aviso</a>
          </aside>
        )}
        <ul className="tiles">
          {days.map(({ day, isUnlocked }) => {
            const status = isUnlocked ? "Disponible" : "Bloqueada";
            return (
              <li key={day}>
                <a
                  id={`tarjeta-${day}`}
                  className={isUnlocked ? "tile tile-open" : "tile"}
                  href={isUnlocked ? paths.card(day) : paths.notice(day)}
                  aria-label={`Tarjeta ${day}, ${status.toLowerCase()}`}
                >
                  <span className="tile-number">{day}</span>
                  <span className="tile-status">{status}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
