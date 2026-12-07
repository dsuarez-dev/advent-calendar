import { CardDetail } from "../../card-detail";

export default async function CardPage({ params }: { params: Promise<{ dia: string }> }) {
  const { dia } = await params;
  return <CardDetail day={dia} />;
}
