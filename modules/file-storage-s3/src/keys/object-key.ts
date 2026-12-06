/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { RequestError } from "../errors.js";

const mimeExtension: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/**
 * Builds `prefix/yyyy/mm/uuid.ext`. The extension comes from the media type.
 * The caller's file name is reduced to a safe stem and is not used as a path.
 */
export function buildObjectKey(input: {
  prefix: string;
  contentType: string;
  fileName: string;
  now: Date;
  id: string;
}): string {
  const ext = extensionFor(input.contentType);
  const year = String(input.now.getUTCFullYear());
  const month = String(input.now.getUTCMonth() + 1).padStart(2, "0");
  const stem = sanitizeStem(input.fileName);
  const id = input.id.replace(/[^a-zA-Z0-9-]/g, "");
  if (!id) throw new RequestError("object id is empty.");
  return `${input.prefix}/${year}/${month}/${id}${stem ? `-${stem}` : ""}.${ext}`;
}

export function extensionFor(contentType: string): string {
  const mime = normalizeMime(contentType);
  const known = mimeExtension[mime];
  if (known) return known;
  const subtype = mime.split("/")[1] ?? "";
  if (/^[a-z0-9]{1,8}$/.test(subtype)) return subtype;
  throw new RequestError("content type is not allowed.");
}

export function normalizeMime(contentType: string): string {
  return contentType.split(";")[0]?.trim().toLowerCase() ?? "";
}

export function sanitizeStem(fileName: string): string {
  const base = fileName.replaceAll("\\", "/").split("/").pop() ?? "";
  const withoutExt = base.replace(/\.[^.]+$/, "");
  return withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function assertKeyInPrefix(key: string, prefix: string): void {
  if (!key || key.includes("\0") || key.includes("\\") || key.includes("..") || key.startsWith("/")) {
    throw new RequestError("object key is not valid.");
  }
  if (!key.startsWith(`${prefix}/`)) {
    throw new RequestError("object key is outside the prefix.");
  }
}

export function thumbKey(key: string): string {
  return key.replace(/\.[^.]+$/, ".thumb.webp");
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/keys/object-key.ts";
