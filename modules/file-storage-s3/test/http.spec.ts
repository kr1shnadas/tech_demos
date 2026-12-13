/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import "reflect-metadata";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { defineStorageConfig } from "../src/config/storage-config.js";
import { ForbiddenError } from "../src/errors.js";
import { StorageModule } from "../src/nest/storage.module.js";
import { MemoryStore, pngBytes } from "./memory-store.js";

describe("http api", () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    if (app) await app.close();
    app = undefined;
  });

  async function boot(store: MemoryStore, images = false) {
    const moduleRef = await Test.createTestingModule({
      imports: [
        StorageModule.register({
          config: defineStorageConfig({
            maxBytes: 1000,
            endpoint: "http://127.0.0.1:9000",
            images: { enabled: images },
          }),
          store,
        }),
      ],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
  }

  it("rejects an extra field, a string size, and an active type", async () => {
    await boot(new MemoryStore());
    const server = app!.getHttpServer();
    await request(server).post("/api/uploads").send({ fileName: "a.png", contentType: "image/png", byteSize: pngBytes.byteLength, note: "x" }).expect(400);
    await request(server).post("/api/uploads").send({ fileName: "a.png", contentType: "image/png", byteSize: "4" }).expect(400);
    await request(server).post("/api/uploads").send({ fileName: "   ", contentType: "image/png", byteSize: 4 }).expect(400);
    await request(server).post("/api/uploads").send({ fileName: "a.svg", contentType: "image/svg+xml", byteSize: 4 }).expect(400);
    const limits = await request(server).get("/api/limits").expect(200);
    expect(limits.body.maxBytes).toBe(1000);
    await request(server).get("/health/live").expect(200);
  });

  it("returns 404 for a missing object, 400 for a bad key, and 200 after a real picture", async () => {
    const store = new MemoryStore();
    await boot(store);
    const server = app!.getHttpServer();
    await request(server).post("/api/uploads/complete").send({ key: "files/2026/12/missingkey.png" }).expect(404);
    await request(server).post("/api/uploads/complete").send({ key: "files/%2e%2e/missingkey.png" }).expect(400);
    await request(server).post("/api/uploads/complete").send({ key: "other/2026/12/missingkey.png" }).expect(400);
    await request(server).get("/api/downloads").query({ key: "files/../missingkey.png" }).expect(400);
    await request(server).delete("/api/objects").query({ key: "files/%2e%2e/missingkey.png" }).expect(400);
    await request(server).get("/api/objects").query({ prefix: "%2e%2e" }).expect(400);

    await store.putBytes("files/2026/12/abcdefgh.png", Buffer.from("<html></html>"), "image/png");
    await request(server).post("/api/uploads/complete").send({ key: "files/2026/12/abcdefgh.png" }).expect(400);
    expect(store.objects.has("files/2026/12/abcdefgh.png")).toBe(false);

    await store.putBytes("files/2026/12/abcdefgh.png", pngBytes, "image/png");
    const done = await request(server).post("/api/uploads/complete").send({ key: "files/2026/12/abcdefgh.png" }).expect(200);
    expect(done.body.size).toBe(pngBytes.byteLength);
    await request(server).delete("/api/objects").query({ key: "files/2026/12/abcdefgh.png" }).expect(204);
  });

  it("returns 403 when storage refuses the key", async () => {
    const store = new MemoryStore();
    store.head = async () => {
      throw new ForbiddenError("storage refused the request.");
    };
    await boot(store);
    await request(app!.getHttpServer()).get("/api/downloads").query({ key: "files/2026/12/abcdefgh.png" }).expect(403);
  });

  it("returns a continuation token after the page cap", async () => {
    const store = new MemoryStore();
    for (let index = 0; index < 101; index += 1) {
      await store.putBytes(`files/batch/id-${String(index).padStart(3, "0")}.png`, pngBytes, "image/png");
    }
    await boot(store);
    const server = app!.getHttpServer();
    const first = await request(server).get("/api/objects").expect(200);
    expect(first.body.objects).toHaveLength(100);
    expect(typeof first.body.continuationToken).toBe("string");
    const second = await request(server).get("/api/objects").query({ continuationToken: first.body.continuationToken }).expect(200);
    expect(second.body.objects).toHaveLength(1);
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

export const buildFingerprint = "file-storage-s3@0.1.0#test/http.spec.ts";
