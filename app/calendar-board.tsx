import { redirect } from "next/navigation";
import { calendarPaths, isCardDay } from "../lib/auth/destinations.mts";
import { getCalendarForRequest } from "../lib/calendar/access";
import { logEvent } from "../lib/diagnostics";
import { SignOut } from "./acceso/sign-out";
import { DoorGrid } from "./door-grid";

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
  const { theme, dedication, cover } = calendar.appearance ?? {};
  const coverSrc = cover ? paths.cover : "/abeto-y-cereza.webp";

  return (
    <main className="calendar experience" data-theme={theme} data-custom-cover={cover ? true : undefined}>
      <section id="portada" className="hero" aria-labelledby="calendar-name" tabIndex={-1}>
        <div className="hero-art">
          <img src={coverSrc}
            alt={cover?.alt ?? ""} fetchPriority="high" />
        </div>
        <div className="hero-copy">
          <p className="eyebrow">Diciembre · {calendar.year}</p>
          <h1 id="calendar-name">{calendar.name}</h1>
          {dedication && <p className="dedication">{dedication}</p>}
          <a className="calendar-button hero-button" href="#tablero">
            Entrar al calendario <span aria-hidden="true">→</span>
          </a>
        </div>
      </section>

      <section id="tablero" className="board" aria-labelledby="board-title" tabIndex={-1}>
        <header className="board-heading">
          <img className="board-illustration" src={coverSrc} alt="" />
          <div className="board-summary">
            <p className="eyebrow">Diciembre {calendar.year}</p>
            <h2 id="board-title">Las 24 puertas</h2>
            <div className="board-availability">
              <p>{available} de {days.length} disponibles</p>
              <meter aria-label="Puertas disponibles" min={0} max={days.length} value={available} />
            </div>
          </div>
          {!isDemo && <SignOut />}
        </header>
        <DoorGrid days={days} year={calendar.year} calendarId={calendarId} initialNotice={linkedCard?.day} />
      </section>
    </main>
  );
}
