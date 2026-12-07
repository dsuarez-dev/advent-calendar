import { coverImageResponse } from "../../../../lib/calendar/image-response";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return coverImageResponse(id);
}
