/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { RequestError } from "../errors.js";

export const supportedMimeTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;

const mimeExtension: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const blockedMime = new Set(["image/svg+xml", "text/html", "application/xhtml+xml"]);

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
  if (!known || isBlockedMime(mime)) throw new RequestError("content type is not allowed.");
  return known;
}

export function normalizeMime(contentType: string): string {
  return contentType.split(";")[0]?.trim().toLowerCase() ?? "";
}

export function isBlockedMime(contentType: string): boolean {
  const mime = normalizeMime(contentType);
  return blockedMime.has(mime) || mime.startsWith("text/");
}

export function isSupportedMime(contentType: string): boolean {
  const mime = normalizeMime(contentType);
  return !isBlockedMime(mime) && Object.prototype.hasOwnProperty.call(mimeExtension, mime);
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
  const decoded = decodeKey(key);
  if (!decoded || decoded.includes("\0") || decoded.includes("\\") || decoded.includes("..") || decoded.startsWith("/")) {
    throw new RequestError("object key is not valid.");
  }
  if (decoded !== key || key.includes("%")) throw new RequestError("object key is not valid.");
  if (!decoded.startsWith(`${prefix}/`)) throw new RequestError("object key is outside the prefix.");
}

/**
 * Accepts only keys this module would issue, including a thumbnail sibling.
 * A key that merely shares the prefix is not enough.
 */
export function assertObjectKey(key: string, prefix: string): void {
  assertKeyInPrefix(key, prefix);
  const escaped = escapeRegExp(prefix);
  const pattern = new RegExp(
    `^${escaped}/\\d{4}/(?:0[1-9]|1[0-2])/[A-Za-z0-9-]{1,120}\\.(?:jpg|png|webp|pdf|thumb\\.webp)$`,
  );
  if (!pattern.test(key)) throw new RequestError("object key is not valid.");
}

export function normalizeUserPrefix(prefix: string | undefined): string {
  if (!prefix?.trim()) return "";
  const trimmed = prefix.trim();
  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    throw new RequestError("prefix is not valid.");
  }
  if (
    trimmed.includes("%") ||
    decoded.includes("%") ||
    decoded.includes("..") ||
    decoded.includes("\\") ||
    decoded.includes("\0") ||
    decoded.startsWith("/")
  ) {
    throw new RequestError("prefix is not valid.");
  }
  const cleaned = decoded.replace(/^\/+|\/+$/g, "");
  if (!cleaned || cleaned.split("/").some((part) => part === "" || part === "." || part === "..")) {
    throw new RequestError("prefix is not valid.");
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9./_-]{0,200}$/.test(cleaned)) {
    throw new RequestError("prefix is not valid.");
  }
  return cleaned;
}

export function thumbKey(key: string): string {
  const next = key.replace(/\.(?:jpg|png|webp|pdf)$/i, ".thumb.webp");
  if (next === key) throw new RequestError("thumbnail key collides with the object.");
  return next;
}

export function contentDisposition(key: string): string {
  const base = key.split("/").pop() ?? "file";
  const ascii = base.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^\.+/, "").slice(0, 120);
  return `attachment; filename="${ascii || "file"}"`;
}

export function matchesMagic(bytes: Buffer, contentType: string): boolean {
  const mime = normalizeMime(contentType);
  if (mime === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === "image/png") {
    return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (mime === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
      bytes.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mime === "application/pdf") return bytes.length >= 5 && bytes.subarray(0, 5).toString("ascii") === "%PDF-";
  return false;
}

function decodeKey(key: string): string {
  try {
    return decodeURIComponent(key);
  } catch {
    throw new RequestError("object key is not valid.");
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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
