import { getCalendarAccess } from "./access";
import { prizeImageContentType } from "./image-format.mts";
import { PrivateImageStoreError, readPrizeImage } from "./images";
import { logEvent } from "../diagnostics";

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
      logEvent("warn", "image-missing", { imageKind: "prize" });
      return new Response(null, { status: 404, headers: privateHeaders });
    }
    return new Response(body, { headers: { ...privateHeaders, "Content-Type": contentType } });
  } catch (error) {
    const details = error instanceof PrivateImageStoreError
      ? error.details
      : { reason: error instanceof Error && error.name === "TimeoutError" ? "timeout" : "read-failed" };
    logEvent("error", "image-read", { imageKind: "prize", ...details });
    return new Response(null, { status: 503, headers: privateHeaders });
  }
}
