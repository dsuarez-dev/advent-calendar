import "server-only";
import { readFile, realpath, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { hasDemoPrizeImage } from "./demo";

export class PrivateImageStoreError extends Error {
  readonly details: { reason: "blob-config-invalid" | "blob-http-error"; status?: number };

  constructor(details: PrivateImageStoreError["details"]) {
    super("El almacén privado de imágenes no está disponible.");
    this.details = details;
  }
}

async function readLocalImage(rootPath: string, calendarId: string, filename: string) {
  try {
    const root = await realpath(rootPath);
    const directory = await realpath(join(root, calendarId));
    if (dirname(directory) !== root) return null;
    const file = await realpath(join(directory, filename));
    if (dirname(file) !== directory || !(await stat(file)).isFile()) return null;
    return new Uint8Array(await readFile(file));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    throw error;
  }
}

export async function readPrizeImage(calendarId: string, filename: string, isDemo: boolean) {
  if (process.env.NODE_ENV === "development") {
    // La demo pública lee únicamente las imágenes de ejemplo versionadas.
    const localImage = isDemo ? null : await readLocalImage(join(process.cwd(), "prizes.local"), calendarId, filename);
    if (localImage) return localImage;
    if (!hasDemoPrizeImage(calendarId, filename)) return null;
    return readLocalImage(join(process.cwd(), "fixtures", "demo-prizes"), calendarId, filename);
  }

  if (isDemo) return null;

  return readPrivateImage("prizes", calendarId, filename);
}

export async function readCoverImage(calendarId: string, filename: string) {
  if (process.env.NODE_ENV === "development") {
    return readLocalImage(join(process.cwd(), "covers.local"), calendarId, filename);
  }

  return readPrivateImage("covers", calendarId, filename);
}

async function readPrivateImage(directory: "prizes" | "covers", calendarId: string, filename: string) {
  const origin = URL.parse(process.env.ADVENT_PRIVATE_BLOB_URL ?? "");
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token || origin?.protocol !== "https:" || origin.port || origin.pathname !== "/" ||
      origin.username || origin.password || origin.search || origin.hash ||
      !/^[a-z0-9_-]+\.private\.blob\.vercel-storage\.com$/.test(origin.hostname)) {
    throw new PrivateImageStoreError({ reason: "blob-config-invalid" });
  }

  const url = new URL(`/${directory}/${calendarId}/${filename}`, origin);
  url.searchParams.set("cache", "0");
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status === 404) return null;
    throw new PrivateImageStoreError({ reason: "blob-http-error", status: response.status });
  }
  return response.body;
}
