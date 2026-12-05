import { redirect } from "next/navigation";
import { isCardDay } from "../lib/auth/destinations.mts";
import { getCalendarForRequest } from "../lib/calendar/access";
import { formatCalendarDate } from "../lib/calendar/days.mts";
import { SignOut } from "./acceso/sign-out";

type HomeProps = {
  searchParams: Promise<{ tarjeta?: string | string[] }>;
};

export default async function Home({ searchParams }: HomeProps) {
  const { tarjeta } = await searchParams;
  const { calendar, days, isDemo } = await getCalendarForRequest(
    isCardDay(tarjeta) ? `/?tarjeta=${tarjeta}` : "/",
  );
  const linkedCard = days.find(({ day }) => String(day) === tarjeta);
  if (linkedCard?.isUnlocked) redirect(`/tarjetas/${linkedCard.day}`);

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
            <a className="back-link" href={`/#tarjeta-${linkedCard.day}`}>Cerrar aviso</a>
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
                  href={isUnlocked ? `/tarjetas/${day}` : `/?tarjeta=${day}#aviso-tarjeta`}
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
