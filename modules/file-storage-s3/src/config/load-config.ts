/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { existsSync, readFileSync } from "node:fs";
import { ConfigError } from "../errors.js";
import { defineStorageConfig, type StorageConfig, type StorageConfigOverrides } from "./storage-config.js";

/**
 * Builds the config from the environment.
 * Unset variables keep the defaults in `defineStorageConfig`.
 * When this reads `process.env` and a `.env` file is present, values already
 * set in the environment win.
 */
export function loadStorageConfig(env: NodeJS.ProcessEnv = process.env): StorageConfig {
  if (env === process.env) loadEnvFile();
  const overrides: StorageConfigOverrides = {};
  if (present(env.STORAGE_BUCKET)) overrides.bucket = env.STORAGE_BUCKET.trim();
  if (present(env.STORAGE_REGION)) overrides.region = env.STORAGE_REGION.trim();
  if (present(env.STORAGE_ENDPOINT)) overrides.endpoint = env.STORAGE_ENDPOINT.trim();
  if (present(env.STORAGE_FORCE_PATH_STYLE)) {
    overrides.forcePathStyle = readBool("STORAGE_FORCE_PATH_STYLE", env.STORAGE_FORCE_PATH_STYLE);
  }
  if (present(env.STORAGE_KEY_PREFIX)) overrides.keyPrefix = env.STORAGE_KEY_PREFIX.trim();
  if (present(env.STORAGE_MAX_BYTES)) overrides.maxBytes = readInt("STORAGE_MAX_BYTES", env.STORAGE_MAX_BYTES);
  if (present(env.STORAGE_ALLOWED_MIME)) {
    overrides.allowedMimeTypes = env.STORAGE_ALLOWED_MIME.split(",").map((item) => item.trim()).filter(Boolean);
  }
  if (present(env.STORAGE_UPLOAD_TTL_SECONDS)) {
    overrides.uploadUrlTtlSeconds = readInt("STORAGE_UPLOAD_TTL_SECONDS", env.STORAGE_UPLOAD_TTL_SECONDS);
  }
  if (present(env.STORAGE_DOWNLOAD_TTL_SECONDS)) {
    overrides.downloadUrlTtlSeconds = readInt("STORAGE_DOWNLOAD_TTL_SECONDS", env.STORAGE_DOWNLOAD_TTL_SECONDS);
  }
  const images: NonNullable<StorageConfigOverrides["images"]> = {};
  if (present(env.STORAGE_IMAGES)) images.enabled = readBool("STORAGE_IMAGES", env.STORAGE_IMAGES);
  if (present(env.STORAGE_IMAGE_MAX_EDGE)) images.maxEdge = readInt("STORAGE_IMAGE_MAX_EDGE", env.STORAGE_IMAGE_MAX_EDGE);
  if (present(env.STORAGE_THUMB_EDGE)) images.thumbEdge = readInt("STORAGE_THUMB_EDGE", env.STORAGE_THUMB_EDGE);
  if (Object.keys(images).length > 0) overrides.images = images;
  if (present(env.STORAGE_ACCESS_KEY_ID)) overrides.accessKeyId = env.STORAGE_ACCESS_KEY_ID;
  if (present(env.STORAGE_SECRET_ACCESS_KEY)) overrides.secretAccessKey = env.STORAGE_SECRET_ACCESS_KEY;
  return defineStorageConfig(overrides);
}

export function loadEnvFile(file = ".env"): void {
  if (!existsSync(file)) return;
  const text = readFileSync(file, "utf8");
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function present(value: string | undefined): value is string {
  return Boolean(value && value.trim());
}

function readInt(name: string, raw: string): number {
  const value = raw.trim();
  if (!/^[0-9]+$/.test(value)) throw new ConfigError(`${name} must be an integer.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new ConfigError(`${name} must be an integer.`);
  return parsed;
}

function readBool(name: string, raw: string): boolean {
  const value = raw.trim().toLowerCase();
  if (value === "true" || value === "1") return true;
  if (value === "false" || value === "0") return false;
  throw new ConfigError(`${name} must be true or false.`);
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/config/load-config.ts";
