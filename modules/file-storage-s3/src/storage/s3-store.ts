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
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { StorageConfig } from "../config/storage-config.js";
import { NotFoundError } from "../errors.js";
import type { ObjectHead, ObjectStore, PutTarget, SignedRequest, StoredObject } from "./types.js";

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

export class S3ObjectStore implements ObjectStore {
  constructor(
    private readonly client: S3Client,
    private readonly bucket: string,
  ) {}

  async presignPut(target: PutTarget): Promise<SignedRequest> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: target.key,
      ContentType: target.contentType,
      ContentLength: target.byteSize,
    });
    const url = await getSignedUrl(this.client, command, { expiresIn: target.ttlSeconds });
    return {
      url,
      headers: { "content-type": target.contentType },
      expiresAt: expiresAt(target.ttlSeconds),
    };
  }

  async presignGet(key: string, ttlSeconds: number): Promise<SignedRequest> {
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    const url = await getSignedUrl(this.client, command, { expiresIn: ttlSeconds });
    return { url, headers: {}, expiresAt: expiresAt(ttlSeconds) };
  }

  async head(key: string): Promise<ObjectHead | null> {
    try {
      const result = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return {
        contentLength: result.ContentLength ?? 0,
        contentType: result.ContentType ?? "",
      };
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  }

  async getBytes(key: string): Promise<Buffer> {
    const result = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    if (!result.Body) throw new NotFoundError("object body is empty.");
    const bytes = await result.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  async putBytes(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        ContentLength: body.byteLength,
      }),
    );
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async list(prefix: string): Promise<StoredObject[]> {
    const result = await this.client.send(
      new ListObjectsV2Command({ Bucket: this.bucket, Prefix: prefix, MaxKeys: 100 }),
    );
    return (result.Contents ?? []).flatMap((item) => {
      if (!item.Key) return [];
      return [{
        key: item.Key,
        size: item.Size ?? 0,
        ...(item.LastModified ? { lastModified: item.LastModified.toISOString() } : {}),
      }];
    });
  }
}

function expiresAt(ttlSeconds: number): string {
  return new Date(Date.now() + ttlSeconds * 1000).toISOString();
}

function isMissing(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return record.name === "NotFound" || record.$metadata?.httpStatusCode === 404;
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
