const imageTypes = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
} as const;

export function prizeImageContentType(filename: string) {
  const match = /^[a-z0-9][a-z0-9_-]*\.(png|jpe?g|webp|avif|gif)$/.exec(filename);
  if (match?.[0] === filename) return imageTypes[match[1] as keyof typeof imageTypes];
}
