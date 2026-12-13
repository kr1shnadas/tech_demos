/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { randomUUID } from "node:crypto";
import type { StorageConfig } from "../config/storage-config.js";
import { NotFoundError, RequestError } from "../errors.js";
import {
  assertObjectKey,
  buildObjectKey,
  isBlockedMime,
  isSupportedMime,
  matchesMagic,
  normalizeMime,
  normalizeUserPrefix,
  thumbKey,
} from "../keys/object-key.js";
import { isImageType, prepareImage } from "./images.js";
import type { ListPage, ObjectHead, ObjectStore, SignedRequest, StoredObject } from "./types.js";

export interface UploadRequest {
  fileName: string;
  contentType: string;
  byteSize: number;
}

export interface UploadGrant extends SignedRequest {
  key: string;
}

export interface CompletedObject {
  key: string;
  size: number;
  contentType: string;
  thumbKey?: string;
}

export interface StorageLimits {
  maxBytes: number;
  allowedMimeTypes: string[];
}

const pageSize = 100;

export class FileService {
  constructor(
    private readonly config: StorageConfig,
    private readonly store: ObjectStore,
    private readonly ids: () => string = () => randomUUID(),
    private readonly now: () => Date = () => new Date(),
  ) {}

  limits(): StorageLimits {
    return { maxBytes: this.config.maxBytes, allowedMimeTypes: [...this.config.allowedMimeTypes] };
  }

  async requestUpload(input: UploadRequest): Promise<UploadGrant> {
    const contentType = normalizeMime(input.contentType);
    assertMime(contentType, this.config.allowedMimeTypes);
    assertSize(input.byteSize, this.config.maxBytes);
    const fileName = input.fileName.trim();
    if (!fileName) throw new RequestError("file name is required.");
    if (fileName.length > 255) throw new RequestError("file name is too long.");
    const key = buildObjectKey({
      prefix: this.config.keyPrefix,
      contentType,
      fileName,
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

  async completeUpload(key: string): Promise<CompletedObject> {
    assertObjectKey(key, this.config.keyPrefix);
    const head = await this.store.head(key);
    if (!head) throw new NotFoundError("object was not found.");
    const contentType = normalizeMime(head.contentType);
    if (head.metadata?.processed === "1") return this.finish(key, head, contentType);
    if (head.contentLength < 1 || head.contentLength > this.config.maxBytes) {
      await this.store.delete(key);
      throw new RequestError("object size is outside the limit.");
    }
    if (!this.accepts(contentType)) {
      await this.store.delete(key);
      throw new RequestError("object type is not allowed.");
    }
    const sniffed = await this.store.readPrefix(key, 32);
    if (!matchesMagic(sniffed, contentType)) {
      await this.store.delete(key);
      throw new RequestError("object bytes do not match the declared type.");
    }
    if (!(this.config.images.enabled && isImageType(contentType))) {
      return { key, size: head.contentLength, contentType };
    }
    const derived = thumbKey(key);
    try {
      const bytes = await this.store.getBytes(key, this.config.maxBytes);
      const prepared = await prepareImage(bytes, contentType, this.config.images);
      if (prepared.main.byteLength < 1 || prepared.main.byteLength > this.config.maxBytes) {
        throw new RequestError("object size is outside the limit.");
      }
      await this.store.putBytes(key, prepared.main, prepared.mainType, { processed: "1" });
      await this.store.putBytes(derived, prepared.thumb, "image/webp", { processed: "1" });
      return {
        key,
        size: prepared.main.byteLength,
        contentType: prepared.mainType,
        thumbKey: derived,
      };
    } catch (error) {
      await this.store.delete(key).catch(() => undefined);
      await this.store.delete(derived).catch(() => undefined);
      if (error instanceof RequestError || error instanceof NotFoundError) throw error;
      throw new RequestError("image could not be read.");
    }
  }

  async requestDownload(key: string): Promise<SignedRequest> {
    assertObjectKey(key, this.config.keyPrefix);
    const head = await this.store.head(key);
    if (!head) throw new NotFoundError("object was not found.");
    return this.store.presignGet(key, this.config.downloadUrlTtlSeconds);
  }

  async remove(key: string): Promise<void> {
    assertObjectKey(key, this.config.keyPrefix);
    await this.store.delete(key);
    if (!key.endsWith(".thumb.webp")) {
      await this.store.delete(thumbKey(key));
    }
  }

  async list(prefix?: string, continuationToken?: string): Promise<ListPage> {
    const extra = normalizeUserPrefix(prefix);
    const scope = `${extra ? `${this.config.keyPrefix}/${extra}` : this.config.keyPrefix}/`;
    if (!scope.startsWith(`${this.config.keyPrefix}/`) || scope.includes("..")) {
      throw new RequestError("prefix is not valid.");
    }
    if (continuationToken !== undefined && !isContinuationToken(continuationToken)) {
      throw new RequestError("continuation token is not valid.");
    }
    return this.store.list(scope, {
      maxKeys: pageSize,
      ...(continuationToken ? { continuationToken } : {}),
    });
  }

  private accepts(contentType: string): boolean {
    return this.config.allowedMimeTypes.includes(contentType) && isSupportedMime(contentType) && !isBlockedMime(contentType);
  }

  private finish(key: string, head: ObjectHead, contentType: string): CompletedObject {
    if (head.contentLength < 1 || head.contentLength > this.config.maxBytes) {
      throw new RequestError("object size is outside the limit.");
    }
    if (!this.accepts(contentType)) throw new RequestError("object type is not allowed.");
    if (this.config.images.enabled && isImageType(contentType) && !key.endsWith(".thumb.webp")) {
      return { key, size: head.contentLength, contentType, thumbKey: thumbKey(key) };
    }
    return { key, size: head.contentLength, contentType };
  }
}

function assertMime(contentType: string, allowed: readonly string[]): void {
  if (!allowed.includes(contentType) || !isSupportedMime(contentType) || isBlockedMime(contentType)) {
    throw new RequestError("content type is not allowed.");
  }
}

function assertSize(byteSize: number, maxBytes: number): void {
  if (!Number.isInteger(byteSize) || byteSize < 1 || byteSize > maxBytes) {
    throw new RequestError("file size is outside the limit.");
  }
}

function isContinuationToken(token: string): boolean {
  if (!token || token.length > 2048) return false;
  return !/[\u0000-\u001f\u007f]/.test(token) && !token.includes("..") && !token.includes("\\");
}

export type { StoredObject };

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/storage/file-service.ts";
