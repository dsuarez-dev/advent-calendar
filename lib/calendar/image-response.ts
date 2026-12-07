import { getCalendarAccess } from "./access";
import { prizeImageContentType } from "./image-format.mts";
import { PrivateImageStoreError, readCoverImage, readPrizeImage } from "./images";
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
  if (!image) return new Response(null, { status: 404, headers: privateHeaders });
  return privateImageResponse(image.file, "prize", () => readPrizeImage(access.calendar.id, image.file, access.isDemo));
}

export async function coverImageResponse(calendarId?: string) {
  const access = await getCalendarAccess(calendarId);
  if (access.status === "unavailable") return new Response(null, { status: 503, headers: privateHeaders });
  if (access.status !== "allowed" || access.isDemo || !access.calendar.appearance?.cover) {
    return new Response(null, { status: 404, headers: privateHeaders });
  }

  const { file } = access.calendar.appearance.cover;
  return privateImageResponse(file, "cover", () => readCoverImage(access.calendar.id, file));
}

async function privateImageResponse(file: string, kind: "prize" | "cover", read: () => ReturnType<typeof readPrizeImage>) {
  const contentType = prizeImageContentType(file);
  if (!contentType) return new Response(null, { status: 404, headers: privateHeaders });

  try {
    const body = await read();
    if (!body) {
      logEvent("warn", "image-missing", { imageKind: kind });
      return new Response(null, { status: 404, headers: privateHeaders });
    }
    return new Response(body, { headers: { ...privateHeaders, "Content-Type": contentType } });
  } catch (error) {
    const details = error instanceof PrivateImageStoreError
      ? error.details
      : { reason: error instanceof Error && error.name === "TimeoutError" ? "timeout" : "read-failed" };
    logEvent("error", "image-read", { imageKind: kind, ...details });
    return new Response(null, { status: 503, headers: privateHeaders });
  }
}
