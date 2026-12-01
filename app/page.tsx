import { redirect } from "next/navigation";
import { getDemoCalendar } from "../lib/calendar/demo";

const openingDate = new Intl.DateTimeFormat("es-ES", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
  year: "numeric",
});

type HomeProps = {
  searchParams: Promise<{ tarjeta?: string | string[] }>;
};

export default async function Home({ searchParams }: HomeProps) {
  const demo = getDemoCalendar();
  if (!demo) {
    return (
      <main className="standalone">
        <h1>Calendario de Adviento</h1>
        <p>El acceso por invitación estará disponible cuando se active el inicio de sesión.</p>
      </main>
    );
  }

  const { calendar, days } = demo;
  const { tarjeta } = await searchParams;
  const linkedCard = days.find(({ day }) => String(day) === tarjeta);
  if (linkedCard?.isUnlocked) redirect(`/tarjetas/${linkedCard.day}`);

  return (
    <main className="calendar">
      <header className="masthead">
        <span className="brand">Adviento</span>
      </header>

      <section className="hero" aria-labelledby="calendar-name">
        <h1 id="calendar-name">{calendar.name}</h1>
      </section>

      <section className="board" aria-labelledby="board-title">
        <h2 id="board-title">Tarjetas</h2>
        {linkedCard && (
          <aside id="aviso-tarjeta" className="lock-notice" tabIndex={-1} aria-labelledby="lock-notice-title">
            <h3 id="lock-notice-title">La tarjeta {linkedCard.day} aún está bloqueada</h3>
            <p>Se abre el <time dateTime={linkedCard.opensOn}>{openingDate.format(new Date(`${linkedCard.opensOn}T00:00:00Z`))}</time> a las 00:00.</p>
            <a className="back-link" href={`/#tarjeta-${linkedCard.day}`}>Cerrar aviso</a>
          </aside>
        )}
        <ul className="tiles">
          {days.map(({ day, isUnlocked }) => (
            <li key={day}>
              <a
                id={`tarjeta-${day}`}
                className={isUnlocked ? "tile tile-open" : "tile"}
                href={isUnlocked ? `/tarjetas/${day}` : `/?tarjeta=${day}#aviso-tarjeta`}
              >
                <span className="tile-number">{day}</span>
                <span className="tile-status">{isUnlocked ? "Disponible" : "Bloqueada"}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
