import { notFound, redirect } from "next/navigation";
import { getDemoCalendar } from "../../../lib/calendar/demo";

export default async function CardDetail({ params }: { params: Promise<{ dia: string }> }) {
  const demo = getDemoCalendar();
  if (!demo) notFound();

  const { dia } = await params;
  const card = demo.days.find(({ day }) => String(day) === dia);
  if (!card) notFound();
  if (!card.isUnlocked) redirect(`/?tarjeta=${card.day}#aviso-tarjeta`);

  const prize = demo.calendar.prizes.find(({ day }) => day === card.day);
  if (!prize) notFound();

  return (
    <main id="detalle" className="calendar card-page">
      <a className="back-link" href={`/#tarjeta-${card.day}`}>Volver al tablero</a>
      <section className="detail" aria-labelledby="detail-title">
        <p className="detail-kicker">Tarjeta {card.day}</p>
        <h1 id="detail-title">{prize.title}</h1>
        <p>{prize.description}</p>
      </section>
    </main>
  );
}
