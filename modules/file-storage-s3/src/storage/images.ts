/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import sharp from "sharp";
import type { ImageSettings } from "../config/storage-config.js";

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

/**
 * Resizes the picture, writes a WebP thumbnail, and drops camera metadata.
 * `rotate` applies the orientation tag and the default sharp output omits EXIF.
 */
export async function prepareImage(input: Buffer, contentType: string, settings: ImageSettings): Promise<PreparedImage> {
  const format = formatByMime[contentType.split(";")[0]?.trim().toLowerCase() ?? ""];
  if (!format) throw new Error("image type is not supported by the pipeline.");
  const fitted = {
    width: settings.maxEdge,
    height: settings.maxEdge,
    fit: "inside" as const,
    withoutEnlargement: true,
  };
  const main = await sharp(input, { failOn: "none" }).rotate().resize(fitted).toFormat(format).toBuffer();
  const thumb = await sharp(input, { failOn: "none" })
    .rotate()
    .resize({ width: settings.thumbEdge, height: settings.thumbEdge, fit: "cover" })
    .webp()
    .toBuffer();
  return { main, mainType: contentType.split(";")[0]?.trim().toLowerCase() ?? contentType, thumb };
}

export function isImageType(contentType: string): boolean {
  return contentType.split(";")[0]?.trim().toLowerCase().startsWith("image/") ?? false;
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
