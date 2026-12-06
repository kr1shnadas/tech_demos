/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import sharp from "sharp";
import type { ImageSettings } from "../config/storage-config.js";
import { RequestError } from "../errors.js";
import { normalizeMime } from "../keys/object-key.js";

export interface PreparedImage {
  main: Buffer;
  mainType: string;
  thumb: Buffer;
}

const formatByMime: Record<string, "jpeg" | "png" | "webp"> = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Rejects pictures whose header claims more than 16 million pixels. */
const pixelLimit = 16_000_000;

/**
 * Resizes the picture, writes a WebP thumbnail, and drops camera metadata.
 * `rotate` applies the orientation tag and the default sharp output omits EXIF.
 */
export async function prepareImage(input: Buffer, contentType: string, settings: ImageSettings): Promise<PreparedImage> {
  const mime = normalizeMime(contentType);
  const format = formatByMime[mime];
  if (!format) throw new RequestError("image type is not supported by the pipeline.");
  try {
    const main = await sharp(input, { failOn: "error", limitInputPixels: pixelLimit, sequentialRead: true })
      .rotate()
      .resize({
        width: settings.maxEdge,
        height: settings.maxEdge,
        fit: "inside",
        withoutEnlargement: true,
      })
      .toFormat(format)
      .toBuffer();
    const thumb = await sharp(input, { failOn: "error", limitInputPixels: pixelLimit, sequentialRead: true })
      .rotate()
      .resize({ width: settings.thumbEdge, height: settings.thumbEdge, fit: "cover" })
      .webp()
      .toBuffer();
    return { main, mainType: mime, thumb };
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError("image could not be read.");
  }
}

export function isImageType(contentType: string): boolean {
  return normalizeMime(contentType).startsWith("image/");
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/storage/images.ts";
