/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { execFileSync } from "node:child_process";
import path from "node:path";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { describe, expect, it } from "vitest";
import { defineStorageConfig } from "../src/config/storage-config.js";
import { NotFoundError } from "../src/errors.js";
import { FileService } from "../src/storage/file-service.js";
import { createS3Client, S3ObjectStore } from "../src/storage/s3-store.js";
import { pngBytes } from "./memory-store.js";

const root = path.resolve(import.meta.dirname, "..");

function dockerReady(): boolean {
  try {
    execFileSync("docker", ["info"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

describe.skipIf(!dockerReady())("minio", () => {
  it("uploads through the form, then confirms, downloads, and deletes", async () => {
    execFileSync("docker", ["compose", "up", "-d", "--wait", "minio"], { cwd: root, stdio: "inherit" });
    execFileSync(path.join(root, "node_modules/.bin/tsx"), ["deploy/bootstrap.ts"], { cwd: root, stdio: "inherit" });

    const config = defineStorageConfig({
      endpoint: "http://127.0.0.1:9000",
      accessKeyId: "minio",
      secretAccessKey: "minio12345",
      forcePathStyle: true,
    });
    const client = createS3Client(config);
    const store = new S3ObjectStore(client, config.bucket);
    const files = new FileService(config, store, () => "livecheck1", () => new Date("2026-12-06T12:00:00.000Z"));
    const grant = await files.requestUpload({
      fileName: "dot.png",
      contentType: "image/png",
      byteSize: pngBytes.byteLength,
    });
    expect(grant.fields?.["Content-Type"]).toBe("image/png");

    const rejected = new FormData();
    for (const [name, value] of Object.entries(grant.fields ?? {})) rejected.append(name, value);
    rejected.append("file", new Blob([Buffer.alloc(pngBytes.byteLength + 5)]), "dot.png");
    const tooBig = await fetch(grant.url, { method: "POST", body: rejected });
    expect(tooBig.status).toBeGreaterThanOrEqual(400);

    const form = new FormData();
    for (const [name, value] of Object.entries(grant.fields ?? {})) form.append(name, value);
    form.append("file", new Blob([pngBytes], { type: "image/png" }), "dot.png");
    const posted = await fetch(grant.url, { method: "POST", body: form });
    expect(posted.status).toBe(204);

    const done = await files.completeUpload(grant.key);
    expect(done.size).toBe(pngBytes.byteLength);
    const download = await files.requestDownload(grant.key);
    const saved = await fetch(download.url);
    expect(saved.status).toBe(200);
    expect(Buffer.from(await saved.arrayBuffer()).equals(pngBytes)).toBe(true);
    expect(saved.headers.get("content-disposition") ?? "").toContain("attachment");
    await files.remove(grant.key);
    await expect(files.completeUpload(grant.key)).rejects.toBeInstanceOf(NotFoundError);

    const mismatched = "files/2026/12/mismatched.png";
    await client.send(new PutObjectCommand({
      Bucket: config.bucket,
      Key: mismatched,
      Body: Buffer.from("not-a-png"),
      ContentType: "image/png",
    }));
    await expect(files.completeUpload(mismatched)).rejects.toThrow(/do not match/);
    expect(await store.head(mismatched)).toBeNull();
    await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: mismatched })).catch(() => undefined);
  }, 180_000);
});

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#test/minio.spec.ts";
