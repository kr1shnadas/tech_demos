/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

export interface PutTarget {
  key: string;
  contentType: string;
  byteSize: number;
  ttlSeconds: number;
}

export interface SignedRequest {
  url: string;
  method: "POST" | "GET";
  headers: Record<string, string>;
  fields?: Record<string, string>;
  expiresAt: string;
}

export interface ObjectHead {
  contentLength: number;
  contentType: string;
  metadata: Record<string, string>;
}

export interface StoredObject {
  key: string;
  size: number;
  lastModified?: string;
}

export interface ListPage {
  objects: StoredObject[];
  continuationToken?: string;
}

export interface ListOptions {
  continuationToken?: string;
  maxKeys?: number;
}

export interface ObjectStore {
  presignPut(target: PutTarget): Promise<SignedRequest>;
  presignGet(key: string, ttlSeconds: number): Promise<SignedRequest>;
  head(key: string): Promise<ObjectHead | null>;
  readPrefix(key: string, maxBytes: number): Promise<Buffer>;
  getBytes(key: string, maxBytes: number): Promise<Buffer>;
  putBytes(key: string, body: Buffer, contentType: string, metadata?: Record<string, string>): Promise<void>;
  delete(key: string): Promise<void>;
  list(prefix: string, options?: ListOptions): Promise<ListPage>;
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/storage/types.ts";
