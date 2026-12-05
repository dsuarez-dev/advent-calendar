import { getCalendarAccess } from "./access";
import { prizeImageContentType } from "./image-format.mts";
import { readPrizeImage } from "./images";
import { reportFailure } from "../diagnostics";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
};

export async function prizeImageResponse(dia: string, calendarId?: string) {
  const access = await getCalendarAccess(calendarId);
  if (access.status === "unavailable") return new Response(null, { status: 503, headers: privateHeaders });
  if (access.status !== "allowed") {
    return new Response(null, { status: 404, headers: privateHeaders });
  }

  const card = access.days.find(({ day }) => String(day) === dia);
  const image = card?.isUnlocked && access.calendar.prizes.find(({ day }) => day === card.day)?.image;
  const contentType = image && prizeImageContentType(image.file);
  if (!image || !contentType) return new Response(null, { status: 404, headers: privateHeaders });

  try {
    const body = await readPrizeImage(access.calendar.id, image.file, access.isDemo);
    if (!body) {
      reportFailure("image-missing");
      return new Response(null, { status: 404, headers: privateHeaders });
    }
    return new Response(body, { headers: { ...privateHeaders, "Content-Type": contentType } });
  } catch {
    reportFailure("image-read");
    return new Response(null, { status: 503, headers: privateHeaders });
  }
}
