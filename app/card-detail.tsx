import { notFound, redirect } from "next/navigation";
import { calendarPaths } from "../lib/auth/destinations.mts";
import { getCalendarForRequest } from "../lib/calendar/access";
import { logEvent } from "../lib/diagnostics";

export async function CardDetail({ day, calendarId }: { day: string; calendarId?: string }) {
  const paths = calendarPaths(calendarId);
  const { calendar, days } = await getCalendarForRequest(paths.card(day), calendarId);
  const card = days.find((entry) => String(entry.day) === day);
  if (!card) {
    logEvent("warn", "card-detail", { reason: "day-not-found" });
    notFound();
  }
  if (!card.isUnlocked) {
    logEvent("info", "card-detail", { reason: "locked", day: card.day });
    redirect(paths.notice(card.day));
  }

  const prize = calendar.prizes.find(({ day }) => day === card.day);
  if (!prize) {
    logEvent("error", "card-detail", { reason: "prize-missing", day: card.day });
    notFound();
  }
  logEvent("info", "card-detail", { reason: "rendered", day: card.day });

  return (
    <main id="detalle" className="calendar card-page" data-theme={calendar.appearance?.theme}>
      <a className="back-link" href={`${paths.board}#tarjeta-${card.day}`}>
        <span aria-hidden="true">←</span> Volver al calendario
      </a>
      <section className={prize.image ? "detail detail-with-image" : "detail"} aria-labelledby="detail-title">
        <header className="detail-heading">
          <p className="eyebrow">{card.day} de diciembre</p>
          <h1 id="detail-title">{prize.title}</h1>
        </header>
        {prize.image && (
          <div className="detail-art">
            <img className="prize-image" src={`${paths.card(card.day)}/imagen`} alt={prize.image.alt} />
          </div>
        )}
        <div className="detail-copy">
          <p>{prize.description}</p>
          {prize.instructions && (
            <section aria-labelledby="prize-instructions">
              <h2 id="prize-instructions">Instrucciones</h2>
              <p className="prize-instructions">{prize.instructions}</p>
            </section>
          )}
          {prize.link && (
            <a className="calendar-button" href={prize.link}>
              Ver premio <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>
      </section>
    </main>
  );
}
