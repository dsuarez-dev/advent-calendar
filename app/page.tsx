import { CalendarBoard } from "./calendar-board";

export default async function Home({ searchParams }: { searchParams: Promise<{ tarjeta?: string | string[] }> }) {
  const { tarjeta } = await searchParams;
  return <CalendarBoard tarjeta={tarjeta} />;
}
