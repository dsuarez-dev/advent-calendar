import { prizeImageResponse } from "../../../../lib/calendar/image-response";

export async function GET(_request: Request, { params }: { params: Promise<{ dia: string }> }) {
  const { dia } = await params;
  return prizeImageResponse(dia);
}
