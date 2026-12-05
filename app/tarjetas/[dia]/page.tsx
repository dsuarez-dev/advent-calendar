import { notFound, redirect } from "next/navigation";
import { getCalendarForRequest } from "../../../lib/calendar/access";

export default async function CardDetail({ params }: { params: Promise<{ dia: string }> }) {
  const { dia } = await params;
  const { calendar, days } = await getCalendarForRequest(`/tarjetas/${dia}`);
  const card = days.find(({ day }) => String(day) === dia);
  if (!card) notFound();
  if (!card.isUnlocked) redirect(`/?tarjeta=${card.day}#aviso-tarjeta`);

  const prize = calendar.prizes.find(({ day }) => day === card.day);
  if (!prize) notFound();

  return (
    <main id="detalle" className="calendar card-page">
      <a className="back-link" href={`/#tarjeta-${card.day}`}>Volver al tablero</a>
      <section className="detail" aria-labelledby="detail-title">
        <p className="detail-kicker">Tarjeta {card.day}</p>
        <h1 id="detail-title">{prize.title}</h1>
        <p>{prize.description}</p>
        {prize.image && (
          <img className="prize-image" src={`/tarjetas/${card.day}/imagen`} alt={prize.image.alt} />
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
