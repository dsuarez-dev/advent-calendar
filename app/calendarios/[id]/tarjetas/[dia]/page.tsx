import { CardDetail } from "../../../../card-detail";

export default async function CardPage({ params }: { params: Promise<{ id: string; dia: string }> }) {
  const { id, dia } = await params;
  return <CardDetail calendarId={id} day={dia} />;
}
