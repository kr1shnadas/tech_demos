/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import { mockClient } from "aws-sdk-client-mock";
import sharp from "sharp";
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { defineStorageConfig } from "../src/config/storage-config.js";
import { ForbiddenError, NotFoundError } from "../src/errors.js";
import { FileService } from "../src/storage/file-service.js";
import { S3ObjectStore } from "../src/storage/s3-store.js";
import { MemoryStore, pngBytes } from "./memory-store.js";

function service(store: MemoryStore, overrides: Parameters<typeof defineStorageConfig>[0] = {}) {
  return new FileService(
    defineStorageConfig({ maxBytes: 1000, endpoint: "http://127.0.0.1:9000", ...overrides }),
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
      files.requestUpload({ fileName: "a.png", contentType: "image/png", byteSize: 5000 }),
    ).rejects.toThrow(/size/);
    await expect(
      files.requestUpload({ fileName: "a.svg", contentType: "image/svg+xml", byteSize: 10 }),
    ).rejects.toThrow(/not allowed/);
    await expect(
      files.requestUpload({ fileName: "   ", contentType: "image/png", byteSize: 10 }),
    ).rejects.toThrow(/file name/);
    expect(store.puts).toHaveLength(0);
  });

  it("returns form fields for the exact type and length, and checks the object on complete", async () => {
    const store = new MemoryStore();
    const files = service(store);
    const grant = await files.requestUpload({ fileName: "../a.png", contentType: "image/png", byteSize: pngBytes.byteLength });
    expect(grant.key).toBe("files/2026/12/abc-a.png");
    expect(grant.method).toBe("POST");
    expect(grant.headers).toEqual({});
    expect(grant.fields?.["Content-Type"]).toBe("image/png");
    expect(store.puts[0]?.byteSize).toBe(pngBytes.byteLength);
    await store.putBytes(grant.key, pngBytes, "image/png");
    const done = await files.completeUpload(grant.key);
    expect(done.size).toBe(pngBytes.byteLength);
    expect(done.contentType).toBe("image/png");
    const again = await files.completeUpload(grant.key);
    expect(again.size).toBe(done.size);
    const listed = await files.list();
    expect(listed.objects.map((item) => item.key)).toContain(grant.key);
    const download = await files.requestDownload(grant.key);
    expect(download.url).toContain("attachment");
    await files.remove(grant.key);
    expect(store.objects.has(grant.key)).toBe(false);
  });

  it("deletes an object whose stored type or size or bytes are outside the rules", async () => {
    const store = new MemoryStore();
    const files = service(store, { maxBytes: 1000 });
    await store.putBytes("files/2026/12/abc.png", Buffer.from("nope"), "application/zip");
    await expect(files.completeUpload("files/2026/12/abc.png")).rejects.toThrow(/not allowed/);
    expect(store.objects.has("files/2026/12/abc.png")).toBe(false);

    await store.putBytes("files/2026/12/abc.png", Buffer.alloc(50), "image/png");
    const small = service(store, { maxBytes: 10 });
    await expect(small.completeUpload("files/2026/12/abc.png")).rejects.toThrow(/size/);
    expect(store.objects.has("files/2026/12/abc.png")).toBe(false);

    await store.putBytes("files/2026/12/abc.png", Buffer.from("not-a-png"), "image/png");
    await expect(files.completeUpload("files/2026/12/abc.png")).rejects.toThrow(/do not match/);
    expect(store.objects.has("files/2026/12/abc.png")).toBe(false);
  });

  it("rejects a missing key, a foreign prefix, and an encoded parent segment", async () => {
    const store = new MemoryStore();
    const files = service(store);
    await expect(files.completeUpload("files/2026/12/missingkey.png")).rejects.toBeInstanceOf(NotFoundError);
    await expect(files.completeUpload("other/2026/12/missingkey.png")).rejects.toThrow(/outside the prefix/);
    await expect(files.completeUpload("files-other/2026/12/missingkey.png")).rejects.toThrow(/outside the prefix/);
    await expect(files.completeUpload("files/%2e%2e/missingkey.png")).rejects.toThrow(/not valid/);
    await expect(files.completeUpload("files/2026/13/missingkey.png")).rejects.toThrow(/not valid/);
    await expect(files.requestDownload("files/%2e%2e/missingkey.png")).rejects.toThrow(/not valid/);
    await expect(files.remove("files/../missingkey.png")).rejects.toThrow(/not valid/);
    expect(store.objects.size).toBe(0);
    await expect(files.list("%2e%2e")).rejects.toThrow(/not valid/);
    await expect(files.list("2026/../../secret")).rejects.toThrow(/not valid/);
  });

  it("pages a long listing and keeps a second image confirm from writing again", async () => {
    const store = new MemoryStore();
    for (let index = 0; index < 101; index += 1) {
      await store.putBytes(`files/2026/12/id-${String(index).padStart(3, "0")}.png`, pngBytes, "image/png");
    }
    const files = service(store);
    const first = await files.list();
    expect(first.objects).toHaveLength(100);
    expect(first.continuationToken).toBeTruthy();
    const second = await files.list(undefined, first.continuationToken);
    expect(second.objects).toHaveLength(1);
    expect(second.continuationToken).toBeUndefined();

    const jpeg = await sharp({
      create: { width: 8, height: 8, channels: 3, background: { r: 1, g: 2, b: 3 } },
    })
      .jpeg()
      .toBuffer();
    const imageStore = new MemoryStore();
    const images = service(imageStore, { images: { enabled: true }, maxBytes: 100_000 });
    const grant = await images.requestUpload({ fileName: "cat.jpg", contentType: "image/jpeg", byteSize: jpeg.byteLength });
    await imageStore.putBytes(grant.key, jpeg, "image/jpeg");
    const done = await images.completeUpload(grant.key);
    expect(done.thumbKey).toBeTruthy();
    expect(done.thumbKey).not.toBe(grant.key);
    expect(done.size).toBe(imageStore.objects.get(grant.key)?.body.byteLength);
    const writes = imageStore.writes;
    const replay = await images.completeUpload(grant.key);
    expect(replay.thumbKey).toBe(done.thumbKey);
    expect(replay.size).toBe(done.size);
    expect(imageStore.writes).toBe(writes);
  });
});

describe("s3 client", () => {
  function client() {
    return new S3Client({
      region: "us-east-1",
      endpoint: "http://127.0.0.1:9000",
      forcePathStyle: true,
      credentials: { accessKeyId: "minio", secretAccessKey: "minio12345" },
    });
  }

  it("pins the media type and the exact length in the form policy", async () => {
    const store = new S3ObjectStore(client(), "files");
    const signed = await store.presignPut({
      key: "files/2026/12/abc.png",
      contentType: "image/png",
      byteSize: 8,
      ttlSeconds: 900,
    });
    expect(signed.method).toBe("POST");
    expect(signed.headers).toEqual({});
    expect(signed.fields?.["Content-Type"]).toBe("image/png");
    const policy = JSON.parse(Buffer.from(signed.fields?.Policy ?? "", "base64").toString("utf8")) as {
      expiration: string;
      conditions: unknown[];
    };
    expect(JSON.stringify(policy.conditions)).toContain("content-length-range");
    expect(JSON.stringify(policy.conditions)).toContain("image/png");
    expect(policy.conditions).toEqual(expect.arrayContaining([["content-length-range", 8, 8]]));
    const huge = await store.presignPut({
      key: "files/2026/12/abc.png",
      contentType: "image/png",
      byteSize: 8,
      ttlSeconds: 9_000_000,
    });
    const longPolicy = JSON.parse(Buffer.from(huge.fields?.Policy ?? "", "base64").toString("utf8")) as { expiration: string };
    expect(Date.parse(longPolicy.expiration) - Date.now()).toBeLessThanOrEqual(604_800 * 1000 + 5_000);
    expect(Date.parse(longPolicy.expiration) - Date.now()).toBeGreaterThan(60_000);
  });

  it("asks the browser to save the file", async () => {
    const store = new S3ObjectStore(client(), "files");
    const signed = await store.presignGet("files/2026/12/abc.png", 300);
    expect(decodeURIComponent(signed.url)).toContain("attachment;");
    expect(signed.headers).toEqual({});
  });

  it("maps a missing object, a refusal, and a truncated page", async () => {
    const s3 = client();
    const mocked = mockClient(s3);
    mocked.on(HeadObjectCommand).rejects({ name: "NoSuchKey", $metadata: { httpStatusCode: 404 } });
    const store = new S3ObjectStore(s3, "files");
    await expect(store.head("files/2026/12/abc.png")).resolves.toBeNull();

    mocked.on(HeadObjectCommand).rejects({ name: "AccessDenied", $metadata: { httpStatusCode: 403 } });
    await expect(store.head("files/2026/12/abc.png")).rejects.toBeInstanceOf(ForbiddenError);

    mocked.on(HeadObjectCommand).resolves({ ContentLength: 8, ContentType: "image/png", Metadata: {} });
    mocked.on(ListObjectsV2Command).resolves({
      IsTruncated: true,
      NextContinuationToken: "next-page",
      Contents: [{ Key: "files/2026/12/abc.png", Size: 8, LastModified: new Date("2026-12-06T12:00:00.000Z") }],
    });
    const listed = await store.list("files/", { maxKeys: 500, continuationToken: "page-1" });
    expect(listed.continuationToken).toBe("next-page");
    const input = mocked.commandCalls(ListObjectsV2Command)[0]?.args[0].input;
    expect(input?.MaxKeys).toBe(100);
    expect(input?.ContinuationToken).toBe("page-1");

    const chunks = Readable.from([Buffer.alloc(40)]);
    mocked.on(GetObjectCommand).resolves({ Body: chunks as never });
    await expect(store.getBytes("files/2026/12/abc.png", 10)).rejects.toThrow(/size/);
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
