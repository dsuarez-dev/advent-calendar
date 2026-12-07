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
    <main id="detalle" className="calendar card-page">
      <a className="back-link" href={`${paths.board}#tarjeta-${card.day}`}>Volver al tablero</a>
      <section className="detail" aria-labelledby="detail-title">
        <p className="detail-kicker">Tarjeta {card.day}</p>
        <h1 id="detail-title">{prize.title}</h1>
        <p>{prize.description}</p>
        {prize.image && (
          <img className="prize-image" src={`${paths.card(card.day)}/imagen`} alt={prize.image.alt} />
        )}
        {prize.instructions && (
          <section aria-labelledby="prize-instructions">
            <h2 id="prize-instructions">Instrucciones</h2>
            <p className="prize-instructions">{prize.instructions}</p>
          </section>
        )}
        {prize.link && <a className="back-link" href={prize.link}>Abrir enlace del premio</a>}
      </section>
    </main>
  );
}
