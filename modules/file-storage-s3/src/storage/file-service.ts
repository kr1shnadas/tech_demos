/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { randomUUID } from "node:crypto";
import type { StorageConfig } from "../config/storage-config.js";
import { NotFoundError, RequestError } from "../errors.js";
import { assertKeyInPrefix, buildObjectKey, normalizeMime, thumbKey } from "../keys/object-key.js";
import { isImageType, prepareImage } from "./images.js";
import type { ObjectStore, SignedRequest, StoredObject } from "./types.js";

export interface UploadRequest {
  fileName: string;
  contentType: string;
  byteSize: number;
}

export interface UploadGrant extends SignedRequest {
  key: string;
}

export class FileService {
  constructor(
    private readonly config: StorageConfig,
    private readonly store: ObjectStore,
    private readonly ids: () => string = () => randomUUID(),
    private readonly now: () => Date = () => new Date(),
  ) {}

  async requestUpload(input: UploadRequest): Promise<UploadGrant> {
    const contentType = normalizeMime(input.contentType);
    assertMime(contentType, this.config.allowedMimeTypes);
    assertSize(input.byteSize, this.config.maxBytes);
    if (!input.fileName.trim()) throw new RequestError("file name is required.");
    const key = buildObjectKey({
      prefix: this.config.keyPrefix,
      contentType,
      fileName: input.fileName,
      now: this.now(),
      id: this.ids(),
    });
    const signed = await this.store.presignPut({
      key,
      contentType,
      byteSize: input.byteSize,
      ttlSeconds: this.config.uploadUrlTtlSeconds,
    });
    return { key, ...signed };
  }

  async completeUpload(key: string): Promise<{ key: string; size: number; contentType: string; thumbKey?: string }> {
    assertKeyInPrefix(key, this.config.keyPrefix);
    const head = await this.store.head(key);
    if (!head) throw new NotFoundError("object was not found.");
    const contentType = normalizeMime(head.contentType);
    if (head.contentLength < 1 || head.contentLength > this.config.maxBytes) {
      await this.store.delete(key);
      throw new RequestError("object size is outside the limit.");
    }
    if (!this.config.allowedMimeTypes.includes(contentType)) {
      await this.store.delete(key);
      throw new RequestError("object type is not allowed.");
    }
    let thumb: string | undefined;
    if (this.config.images.enabled && isImageType(contentType)) {
      const bytes = await this.store.getBytes(key);
      const prepared = await prepareImage(bytes, contentType, this.config.images);
      await this.store.putBytes(key, prepared.main, prepared.mainType);
      thumb = thumbKey(key);
      await this.store.putBytes(thumb, prepared.thumb, "image/webp");
    }
    return { key, size: head.contentLength, contentType, ...(thumb ? { thumbKey: thumb } : {}) };
  }

  async requestDownload(key: string): Promise<SignedRequest> {
    assertKeyInPrefix(key, this.config.keyPrefix);
    const head = await this.store.head(key);
    if (!head) throw new NotFoundError("object was not found.");
    return this.store.presignGet(key, this.config.downloadUrlTtlSeconds);
  }

  async remove(key: string): Promise<void> {
    assertKeyInPrefix(key, this.config.keyPrefix);
    await this.store.delete(key);
    if (!key.endsWith(".thumb.webp")) {
      await this.store.delete(thumbKey(key));
    }
  }

  async list(prefix?: string): Promise<StoredObject[]> {
    const scope = prefix?.trim() ? `${this.config.keyPrefix}/${prefix.trim().replace(/^\/+|\/+$/g, "")}` : this.config.keyPrefix;
    if (scope.includes("..")) throw new RequestError("prefix is not valid.");
    return this.store.list(`${scope}/`);
  }
}

function assertMime(contentType: string, allowed: readonly string[]): void {
  if (!allowed.includes(contentType)) throw new RequestError("content type is not allowed.");
}

function assertSize(byteSize: number, maxBytes: number): void {
  if (!Number.isInteger(byteSize) || byteSize < 1 || byteSize > maxBytes) {
    throw new RequestError("file size is outside the limit.");
  }
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/storage/file-service.ts";
