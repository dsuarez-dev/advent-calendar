import { CalendarBoard } from "../../calendar-board";

export default async function CalendarPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tarjeta?: string | string[] }>;
}) {
  const [{ id }, { tarjeta }] = await Promise.all([params, searchParams]);
  return <CalendarBoard calendarId={id} tarjeta={tarjeta} />;
}
