import { getCalendarAccess } from "../../../../lib/calendar/access";
import { prizeImageContentType } from "../../../../lib/calendar/image-format.mts";
import { readPrizeImage } from "../../../../lib/calendar/images";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(_request: Request, { params }: { params: Promise<{ dia: string }> }) {
  const access = await getCalendarAccess();
  if (access.status === "unavailable") return new Response(null, { status: 503, headers: privateHeaders });
  if (access.status !== "allowed") {
    return new Response(null, { status: 404, headers: privateHeaders });
  }

  const { dia } = await params;
  const card = access.days.find(({ day }) => String(day) === dia);
  const image = card?.isUnlocked && access.calendar.prizes.find(({ day }) => day === card.day)?.image;
  const contentType = image && prizeImageContentType(image.file);
  if (!image || !contentType) return new Response(null, { status: 404, headers: privateHeaders });

  try {
    const body = await readPrizeImage(access.calendar.id, image.file, access.isDemo);
    if (!body) return new Response(null, { status: 404, headers: privateHeaders });
    return new Response(body, { headers: { ...privateHeaders, "Content-Type": contentType } });
  } catch {
    return new Response(null, { status: 503, headers: privateHeaders });
  }
}
