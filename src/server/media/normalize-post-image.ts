import sharp from "sharp";

const supportedImageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export type NormalizedPostImage = {
  buffer: Buffer;
  mimeType: string;
  extension: string;
};

export function isHeicImage(file: Pick<File, "name" | "type">) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  return file.type.toLowerCase() === "image/heic"
    || file.type.toLowerCase() === "image/heif"
    || extension === "heic"
    || extension === "heif";
}

export function isSupportedPostImage(file: Pick<File, "name" | "type">) {
  return supportedImageTypes.has(file.type.toLowerCase()) || isHeicImage(file);
}

export async function normalizePostImage(file: File): Promise<NormalizedPostImage> {
  const source = Buffer.from(await file.arrayBuffer());
  if (isHeicImage(file)) {
    const buffer = await sharp(source, { limitInputPixels: 80_000_000 })
      .rotate()
      .jpeg({ quality: 90, mozjpeg: true })
      .toBuffer();
    return { buffer, mimeType: "image/jpeg", extension: "jpg" };
  }

  const mimeType = file.type.toLowerCase();
  if (!supportedImageTypes.has(mimeType)) throw new Error("Unsupported image type");
  return {
    buffer: source,
    mimeType,
    extension: mimeType === "image/jpeg" ? "jpg" : mimeType.slice("image/".length),
  };
}
