/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { StorageConfig } from "../config/storage-config.js";
import { ForbiddenError, NotFoundError, RequestError } from "../errors.js";
import { contentDisposition } from "../keys/object-key.js";
import type { ListOptions, ListPage, ObjectHead, ObjectStore, PutTarget, SignedRequest, StoredObject } from "./types.js";

const minTtlSeconds = 60;
const maxTtlSeconds = 604_800;
const maxPageSize = 100;

export function createS3Client(config: StorageConfig): S3Client {
  const settings: S3ClientConfig = { region: config.region };
  if (config.endpoint) settings.endpoint = config.endpoint;
  settings.forcePathStyle = config.forcePathStyle;
  if (config.accessKeyId && config.secretAccessKey) {
    settings.credentials = {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    };
  }
  return new S3Client(settings);
}

export function clampTtl(ttlSeconds: number): number {
  if (!Number.isFinite(ttlSeconds)) return minTtlSeconds;
  return Math.min(maxTtlSeconds, Math.max(minTtlSeconds, Math.floor(ttlSeconds)));
}

export class S3ObjectStore implements ObjectStore {
  constructor(
    private readonly client: S3Client,
    private readonly bucket: string,
  ) {}

  async presignPut(target: PutTarget): Promise<SignedRequest> {
    const ttlSeconds = clampTtl(target.ttlSeconds);
    const { url, fields } = await createPresignedPost(this.client, {
      Bucket: this.bucket,
      Key: target.key,
      Expires: ttlSeconds,
      Fields: {
        "Content-Type": target.contentType,
        success_action_status: "204",
      },
      Conditions: [
        ["content-length-range", target.byteSize, target.byteSize],
        ["eq", "$Content-Type", target.contentType],
        ["eq", "$success_action_status", "204"],
      ],
    });
    return {
      url,
      method: "POST",
      headers: {},
      fields,
      expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
    };
  }

  async presignGet(key: string, ttlSeconds: number): Promise<SignedRequest> {
    const ttl = clampTtl(ttlSeconds);
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ResponseContentDisposition: contentDisposition(key),
    });
    const url = await getSignedUrl(this.client, command, { expiresIn: ttl });
    return { url, method: "GET", headers: {}, expiresAt: new Date(Date.now() + ttl * 1000).toISOString() };
  }

  async head(key: string): Promise<ObjectHead | null> {
    try {
      const result = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return {
        contentLength: result.ContentLength ?? 0,
        contentType: result.ContentType ?? "",
        metadata: result.Metadata ?? {},
      };
    } catch (error) {
      if (isMissing(error)) return null;
      throw mapStorageError(error);
    }
  }

  async readPrefix(key: string, maxBytes: number): Promise<Buffer> {
    const limit = clampRead(maxBytes);
    try {
      const result = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Range: `bytes=0-${limit - 1}`,
        }),
      );
      if (!result.Body) throw new NotFoundError("object body is empty.");
      return await readLimited(result.Body, limit);
    } catch (error) {
      throw mapStorageError(error);
    }
  }

  async getBytes(key: string, maxBytes: number): Promise<Buffer> {
    const limit = clampRead(maxBytes);
    try {
      const result = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      if (!result.Body) throw new NotFoundError("object body is empty.");
      return await readLimited(result.Body, limit);
    } catch (error) {
      throw mapStorageError(error);
    }
  }

  async putBytes(key: string, body: Buffer, contentType: string, metadata?: Record<string, string>): Promise<void> {
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          ContentLength: body.byteLength,
          ...(metadata ? { Metadata: metadata } : {}),
        }),
      );
    } catch (error) {
      throw mapStorageError(error);
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
    } catch (error) {
      if (isMissing(error)) return;
      throw mapStorageError(error);
    }
  }

  async list(prefix: string, options?: ListOptions): Promise<ListPage> {
    try {
      const result = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: prefix,
          MaxKeys: clampPage(options?.maxKeys),
          ...(options?.continuationToken ? { ContinuationToken: options.continuationToken } : {}),
        }),
      );
      const objects: StoredObject[] = (result.Contents ?? []).flatMap((item) => {
        if (!item.Key) return [];
        return [{
          key: item.Key,
          size: item.Size ?? 0,
          ...(item.LastModified ? { lastModified: item.LastModified.toISOString() } : {}),
        }];
      });
      return {
        objects,
        ...(result.IsTruncated && result.NextContinuationToken
          ? { continuationToken: result.NextContinuationToken }
          : {}),
      };
    } catch (error) {
      throw mapStorageError(error);
    }
  }
}

function clampPage(value: number | undefined): number {
  if (!value || !Number.isFinite(value)) return maxPageSize;
  return Math.min(maxPageSize, Math.max(1, Math.floor(value)));
}

function clampRead(value: number): number {
  if (!Number.isFinite(value) || value < 1) return 1;
  return Math.floor(value);
}

async function readLimited(body: unknown, maxBytes: number): Promise<Buffer> {
  if (!body || typeof body !== "object") throw new NotFoundError("object body is empty.");
  const stream = body as AsyncIterable<Uint8Array | Buffer | string> & {
    destroy?: () => void;
    transformToByteArray?: () => Promise<Uint8Array>;
  };
  if (typeof stream[Symbol.asyncIterator] === "function") {
    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of stream) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.byteLength;
      if (total > maxBytes) {
        stream.destroy?.();
        throw new RequestError("object size is outside the limit.");
      }
      chunks.push(buf);
    }
    return Buffer.concat(chunks);
  }
  if (typeof stream.transformToByteArray === "function") {
    const bytes = await stream.transformToByteArray();
    if (bytes.byteLength > maxBytes) throw new RequestError("object size is outside the limit.");
    return Buffer.from(bytes);
  }
  throw new NotFoundError("object body is empty.");
}

function mapStorageError(error: unknown): unknown {
  if (error instanceof RequestError || error instanceof NotFoundError || error instanceof ForbiddenError) return error;
  if (isMissing(error)) return new NotFoundError("object was not found.");
  if (isDenied(error)) return new ForbiddenError("storage refused the request.");
  return error;
}

function isMissing(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return record.name === "NotFound" || record.name === "NoSuchKey" || record.$metadata?.httpStatusCode === 404;
}

function isDenied(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return record.name === "AccessDenied" || record.name === "Forbidden" || record.$metadata?.httpStatusCode === 403;
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/storage/s3-store.ts";
