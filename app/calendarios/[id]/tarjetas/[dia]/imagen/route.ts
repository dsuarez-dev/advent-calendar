import { prizeImageResponse } from "../../../../../../lib/calendar/image-response";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; dia: string }> }) {
  const { id, dia } = await params;
  return prizeImageResponse(dia, id);
}
