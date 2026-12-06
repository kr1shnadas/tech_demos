/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

export interface ListedObject {
  key: string;
  size: number;
}

export interface ObjectPage {
  objects: ListedObject[];
  continuationToken?: string;
}

export async function collectObjects(
  load: (token?: string) => Promise<ObjectPage>,
  pageCap = 20,
): Promise<ListedObject[]> {
  const collected: ListedObject[] = [];
  let token: string | undefined;
  for (let page = 0; page < pageCap; page += 1) {
    const body = await load(token);
    collected.push(...body.objects);
    if (!body.continuationToken) return collected;
    token = body.continuationToken;
  }
  return collected;
}

export function readLimits(payload: unknown): { maxBytes: number; allowedMimeTypes: string[] } {
  if (!payload || typeof payload !== "object") throw new Error("limits are missing.");
  const record = payload as { maxBytes?: unknown; allowedMimeTypes?: unknown };
  if (typeof record.maxBytes !== "number" || !Number.isSafeInteger(record.maxBytes) || record.maxBytes < 1) {
    throw new Error("limits are missing.");
  }
  if (!Array.isArray(record.allowedMimeTypes) || record.allowedMimeTypes.length < 1) {
    throw new Error("limits are missing.");
  }
  if (!record.allowedMimeTypes.every((item) => typeof item === "string" && item.length > 0)) {
    throw new Error("limits are missing.");
  }
  return { maxBytes: record.maxBytes, allowedMimeTypes: [...record.allowedMimeTypes] };
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#demo/react/list.ts";
