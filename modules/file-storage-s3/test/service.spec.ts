/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { HeadObjectCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import { mockClient } from "aws-sdk-client-mock";
import { describe, expect, it } from "vitest";
import { defineStorageConfig } from "../src/config/storage-config.js";
import { FileService } from "../src/storage/file-service.js";
import { S3ObjectStore } from "../src/storage/s3-store.js";
import type { ObjectHead, ObjectStore, PutTarget, SignedRequest, StoredObject } from "../src/storage/types.js";

class MemoryStore implements ObjectStore {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();
  readonly puts: PutTarget[] = [];

  async presignPut(target: PutTarget): Promise<SignedRequest> {
    this.puts.push(target);
    return {
      url: `http://127.0.0.1:9000/files/${target.key}`,
      headers: { "content-type": target.contentType },
      expiresAt: "2026-12-06T12:15:00.000Z",
    };
  }

  async presignGet(key: string): Promise<SignedRequest> {
    return { url: `http://127.0.0.1:9000/files/${key}`, headers: {}, expiresAt: "2026-12-06T12:05:00.000Z" };
  }

  async head(key: string): Promise<ObjectHead | null> {
    const found = this.objects.get(key);
    if (!found) return null;
    return { contentLength: found.body.byteLength, contentType: found.contentType };
  }

  async getBytes(key: string): Promise<Buffer> {
    const found = this.objects.get(key);
    if (!found) throw new Error("missing");
    return found.body;
  }

  async putBytes(key: string, body: Buffer, contentType: string): Promise<void> {
    this.objects.set(key, { body, contentType });
  }

  async delete(key: string): Promise<void> {
    this.objects.delete(key);
  }

  async list(prefix: string): Promise<StoredObject[]> {
    return [...this.objects.keys()]
      .filter((key) => key.startsWith(prefix))
      .map((key) => ({ key, size: this.objects.get(key)?.body.byteLength ?? 0 }));
  }
}

function service(store: MemoryStore, maxBytes = 100) {
  return new FileService(
    defineStorageConfig({ maxBytes, endpoint: "http://127.0.0.1:9000" }),
    store,
    () => "abc",
    () => new Date("2026-12-06T12:00:00.000Z"),
  );
}

describe("file service", () => {
  it("rejects a type or a size outside the config", async () => {
    const store = new MemoryStore();
    const files = service(store);
    await expect(
      files.requestUpload({ fileName: "a.zip", contentType: "application/zip", byteSize: 10 }),
    ).rejects.toThrow(/not allowed/);
    await expect(
      files.requestUpload({ fileName: "a.png", contentType: "image/png", byteSize: 1000 }),
    ).rejects.toThrow(/size/);
    expect(store.puts).toHaveLength(0);
  });

  it("returns a namespaced key and checks the object on complete", async () => {
    const store = new MemoryStore();
    const files = service(store);
    const grant = await files.requestUpload({ fileName: "../a.png", contentType: "image/png", byteSize: 4 });
    expect(grant.key).toBe("files/2026/12/abc-a.png");
    expect(grant.headers["content-type"]).toBe("image/png");
    await store.putBytes(grant.key, Buffer.from("png!"), "image/png");
    const done = await files.completeUpload(grant.key);
    expect(done.size).toBe(4);
    expect(done.contentType).toBe("image/png");
    const listed = await files.list();
    expect(listed.map((item) => item.key)).toContain(grant.key);
    const download = await files.requestDownload(grant.key);
    expect(download.url).toContain(grant.key);
    await files.remove(grant.key);
    expect(store.objects.has(grant.key)).toBe(false);
  });

  it("deletes an object whose stored type is not allowed", async () => {
    const store = new MemoryStore();
    const files = service(store);
    await store.putBytes("files/2026/12/abc.png", Buffer.from("nope"), "application/zip");
    await expect(files.completeUpload("files/2026/12/abc.png")).rejects.toThrow(/not allowed/);
    expect(store.objects.has("files/2026/12/abc.png")).toBe(false);
  });
});

describe("s3 client", () => {
  it("signs a put URL and reads a head response", async () => {
    const client = new S3Client({
      region: "us-east-1",
      endpoint: "http://127.0.0.1:9000",
      forcePathStyle: true,
      credentials: { accessKeyId: "minio", secretAccessKey: "minio12345" },
    });
    const mocked = mockClient(client);
    mocked.on(HeadObjectCommand).resolves({ ContentLength: 8, ContentType: "image/png" });
    mocked.on(ListObjectsV2Command).resolves({
      Contents: [{ Key: "files/2026/12/abc.png", Size: 8, LastModified: new Date("2026-12-06T12:00:00.000Z") }],
    });
    const store = new S3ObjectStore(client, "files");
    const signed = await store.presignPut({
      key: "files/2026/12/abc.png",
      contentType: "image/png",
      byteSize: 8,
      ttlSeconds: 900,
    });
    expect(signed.url).toContain("files");
    expect(signed.headers["content-type"]).toBe("image/png");
    const head = await store.head("files/2026/12/abc.png");
    expect(head).toEqual({ contentLength: 8, contentType: "image/png" });
    const listed = await store.list("files/");
    expect(listed[0]?.key).toBe("files/2026/12/abc.png");
    mocked.restore();
  });
});

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#test/service.spec.ts";
