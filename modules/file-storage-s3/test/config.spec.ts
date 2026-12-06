/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { describe, expect, it } from "vitest";
import { defaultStorageConfig, defineStorageConfig } from "../src/config/storage-config.js";
import { loadStorageConfig } from "../src/config/load-config.js";

describe("storage config", () => {
  it("starts from the local defaults", () => {
    const config = defineStorageConfig();
    expect(config.bucket).toBe("files");
    expect(config.region).toBe("us-east-1");
    expect(config.endpoint).toBeUndefined();
    expect(config.forcePathStyle).toBe(false);
    expect(config.keyPrefix).toBe("files");
    expect(config.maxBytes).toBe(10 * 1024 * 1024);
    expect(config.allowedMimeTypes).toEqual(defaultStorageConfig.allowedMimeTypes);
    expect(config.uploadUrlTtlSeconds).toBe(900);
    expect(config.downloadUrlTtlSeconds).toBe(300);
    expect(config.images).toEqual({ enabled: false, maxEdge: 1600, thumbEdge: 320 });
  });

  it("turns path style on when an endpoint is set", () => {
    const config = defineStorageConfig({ endpoint: "http://127.0.0.1:9000" });
    expect(config.endpoint).toBe("http://127.0.0.1:9000");
    expect(config.forcePathStyle).toBe(true);
    expect(config.maxBytes).toBe(defaultStorageConfig.maxBytes);
  });

  it("rejects a media type list that repeats a value", () => {
    expect(() => defineStorageConfig({ allowedMimeTypes: ["image/png", "image/png"] })).toThrow(/twice/);
  });

  it("rejects a path-style contradiction, a path on the endpoint, and an active type", () => {
    expect(() => defineStorageConfig({ endpoint: "http://127.0.0.1:9000", forcePathStyle: false })).toThrow(/forcePathStyle/);
    expect(() => defineStorageConfig({ endpoint: "http://127.0.0.1:9000/files" })).toThrow(/origin/);
    expect(() => defineStorageConfig({ allowedMimeTypes: ["image/svg+xml"] })).toThrow(/will not store/);
    expect(() => defineStorageConfig({ allowedMimeTypes: ["text/html"] })).toThrow(/will not store/);
    expect(() => defineStorageConfig({ uploadUrlTtlSeconds: 10 })).toThrow(/uploadUrlTtlSeconds/);
  });

  it("reads numbers and booleans from strings", () => {
    const disabled = loadStorageConfig({
      STORAGE_IMAGES: "false",
      STORAGE_FORCE_PATH_STYLE: "0",
      STORAGE_MAX_BYTES: "2048",
    });
    expect(disabled.images.enabled).toBe(false);
    expect(disabled.forcePathStyle).toBe(false);
    expect(disabled.maxBytes).toBe(2048);
    expect(() => loadStorageConfig({ STORAGE_MAX_BYTES: "10.5" })).toThrow(/integer/);
    expect(() => loadStorageConfig({ STORAGE_IMAGES: "yes" })).toThrow(/true or false/);
    expect(() => loadStorageConfig({ STORAGE_MAX_BYTES: "999999999999999999999" })).toThrow(/integer/);
  });

  it("reads the environment", () => {
    const config = loadStorageConfig({
      STORAGE_BUCKET: "study-files",
      STORAGE_REGION: "eu-west-1",
      STORAGE_ENDPOINT: "http://minio:9000",
      STORAGE_FORCE_PATH_STYLE: "true",
      STORAGE_KEY_PREFIX: "uploads",
      STORAGE_MAX_BYTES: "2048",
      STORAGE_ALLOWED_MIME: "image/png,application/pdf",
      STORAGE_UPLOAD_TTL_SECONDS: "120",
      STORAGE_DOWNLOAD_TTL_SECONDS: "180",
      STORAGE_IMAGES: "true",
      STORAGE_IMAGE_MAX_EDGE: "800",
      STORAGE_THUMB_EDGE: "160",
      STORAGE_ACCESS_KEY_ID: "minio",
      STORAGE_SECRET_ACCESS_KEY: "minio12345",
    });
    expect(config.bucket).toBe("study-files");
    expect(config.region).toBe("eu-west-1");
    expect(config.endpoint).toBe("http://minio:9000");
    expect(config.keyPrefix).toBe("uploads");
    expect(config.maxBytes).toBe(2048);
    expect(config.allowedMimeTypes).toEqual(["image/png", "application/pdf"]);
    expect(config.uploadUrlTtlSeconds).toBe(120);
    expect(config.downloadUrlTtlSeconds).toBe(180);
    expect(config.images).toEqual({ enabled: true, maxEdge: 800, thumbEdge: 160 });
    expect(config.accessKeyId).toBe("minio");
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

export const buildFingerprint = "file-storage-s3@0.1.0#test/config.spec.ts";
