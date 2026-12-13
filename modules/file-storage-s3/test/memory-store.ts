/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import type {
  ListOptions,
  ListPage,
  ObjectHead,
  ObjectStore,
  PutTarget,
  SignedRequest,
  StoredObject,
} from "../src/storage/types.js";

export class MemoryStore implements ObjectStore {
  readonly objects = new Map<string, { body: Buffer; contentType: string; metadata: Record<string, string> }>();
  readonly puts: PutTarget[] = [];
  writes = 0;

  async presignPut(target: PutTarget): Promise<SignedRequest> {
    this.puts.push(target);
    return {
      url: `http://127.0.0.1:9000/files/${target.key}`,
      method: "POST",
      headers: {},
      fields: { "Content-Type": target.contentType, key: target.key },
      expiresAt: "2026-12-06T12:15:00.000Z",
    };
  }

  async presignGet(key: string): Promise<SignedRequest> {
    return {
      url: `http://127.0.0.1:9000/files/${key}?response-content-disposition=attachment`,
      method: "GET",
      headers: {},
      expiresAt: "2026-12-06T12:05:00.000Z",
    };
  }

  async head(key: string): Promise<ObjectHead | null> {
    const found = this.objects.get(key);
    if (!found) return null;
    return { contentLength: found.body.byteLength, contentType: found.contentType, metadata: { ...found.metadata } };
  }

  async readPrefix(key: string, maxBytes: number): Promise<Buffer> {
    const found = this.objects.get(key);
    if (!found) throw new Error("missing");
    return found.body.subarray(0, maxBytes);
  }

  async getBytes(key: string, maxBytes: number): Promise<Buffer> {
    const found = this.objects.get(key);
    if (!found) throw new Error("missing");
    if (found.body.byteLength > maxBytes) throw new Error("object size is outside the limit.");
    return found.body;
  }

  async putBytes(key: string, body: Buffer, contentType: string, metadata?: Record<string, string>): Promise<void> {
    this.writes += 1;
    this.objects.set(key, { body, contentType, metadata: metadata ?? {} });
  }

  async delete(key: string): Promise<void> {
    this.objects.delete(key);
  }

  async list(prefix: string, options?: ListOptions): Promise<ListPage> {
    const maxKeys = Math.min(100, Math.max(1, options?.maxKeys ?? 100));
    const start = options?.continuationToken ? Number(options.continuationToken) : 0;
    const keys = [...this.objects.keys()].filter((key) => key.startsWith(prefix)).sort();
    const slice = keys.slice(start, start + maxKeys);
    const objects: StoredObject[] = slice.map((key) => ({ key, size: this.objects.get(key)?.body.byteLength ?? 0 }));
    const next = start + maxKeys < keys.length ? String(start + maxKeys) : undefined;
    return { objects, ...(next ? { continuationToken: next } : {}) };
  }
}

export const pngBytes = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#test/memory-store.ts";
