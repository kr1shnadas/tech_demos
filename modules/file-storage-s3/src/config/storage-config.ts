/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { z } from "zod";
import { ConfigError } from "../errors.js";
import { isBlockedMime, isSupportedMime } from "../keys/object-key.js";

const mimeType = z.string().regex(/^[\w.+-]+\/[\w.+-]+$/, "must be a media type");

const imageSettings = z
  .object({
    enabled: z.boolean(),
    maxEdge: z.number().int().min(64).max(8192),
    thumbEdge: z.number().int().min(32).max(2048),
  })
  .strict();

export const storageSchema = z
  .object({
    bucket: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/, "must be a bucket name"),
    region: z.string().regex(/^[a-z0-9-]{2,32}$/, "must be a region name"),
    endpoint: z.string().url().optional(),
    forcePathStyle: z.boolean(),
    keyPrefix: z.string().regex(/^[a-z0-9][a-z0-9-]{0,40}$/, "must be a lowercase prefix"),
    maxBytes: z.number().int().min(1).max(5_368_709_120),
    allowedMimeTypes: z.array(mimeType).min(1).max(20),
    uploadUrlTtlSeconds: z.number().int().min(60).max(86_400),
    downloadUrlTtlSeconds: z.number().int().min(60).max(86_400),
    images: imageSettings,
    accessKeyId: z.string().min(1).max(128).optional(),
    secretAccessKey: z.string().min(1).max(256).optional(),
  })
  .strict()
  .superRefine((config, ctx) => {
    if (config.endpoint && !config.forcePathStyle) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["forcePathStyle"],
        message: "must be true when an endpoint override is set.",
      });
    }
    if (new Set(config.allowedMimeTypes).size !== config.allowedMimeTypes.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["allowedMimeTypes"],
        message: "lists a type twice.",
      });
    }
    if ((config.accessKeyId === undefined) !== (config.secretAccessKey === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["accessKeyId"],
        message: "access key and secret must be set together.",
      });
    }
    if (config.allowedMimeTypes.some((mime) => isBlockedMime(mime) || !isSupportedMime(mime))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["allowedMimeTypes"],
        message: "includes a type this module will not store.",
      });
    }
    if (config.endpoint && !isOrigin(config.endpoint)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endpoint"],
        message: "must be an http origin without a path.",
      });
    }
  });

export type ImageSettings = z.infer<typeof imageSettings>;
export type StorageConfig = z.infer<typeof storageSchema>;

export interface StorageConfigOverrides {
  bucket?: string;
  region?: string;
  endpoint?: string;
  forcePathStyle?: boolean;
  keyPrefix?: string;
  maxBytes?: number;
  allowedMimeTypes?: string[];
  uploadUrlTtlSeconds?: number;
  downloadUrlTtlSeconds?: number;
  images?: Partial<ImageSettings>;
  accessKeyId?: string;
  secretAccessKey?: string;
}

export const defaultStorageConfig: StorageConfig = {
  bucket: "files",
  region: "us-east-1",
  forcePathStyle: false,
  keyPrefix: "files",
  maxBytes: 10 * 1024 * 1024,
  allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
  uploadUrlTtlSeconds: 900,
  downloadUrlTtlSeconds: 300,
  images: {
    enabled: false,
    maxEdge: 1600,
    thumbEdge: 320,
  },
};

export function defineStorageConfig(overrides: StorageConfigOverrides = {}): StorageConfig {
  const endpoint = overrides.endpoint?.trim();
  const config = {
    bucket: overrides.bucket ?? defaultStorageConfig.bucket,
    region: overrides.region ?? defaultStorageConfig.region,
    forcePathStyle: overrides.forcePathStyle ?? Boolean(endpoint),
    keyPrefix: overrides.keyPrefix ?? defaultStorageConfig.keyPrefix,
    maxBytes: overrides.maxBytes ?? defaultStorageConfig.maxBytes,
    allowedMimeTypes: overrides.allowedMimeTypes ?? [...defaultStorageConfig.allowedMimeTypes],
    uploadUrlTtlSeconds: overrides.uploadUrlTtlSeconds ?? defaultStorageConfig.uploadUrlTtlSeconds,
    downloadUrlTtlSeconds: overrides.downloadUrlTtlSeconds ?? defaultStorageConfig.downloadUrlTtlSeconds,
    images: { ...defaultStorageConfig.images, ...defined(overrides.images ?? {}) },
    ...(endpoint ? { endpoint } : {}),
    ...(overrides.accessKeyId ? { accessKeyId: overrides.accessKeyId } : {}),
    ...(overrides.secretAccessKey ? { secretAccessKey: overrides.secretAccessKey } : {}),
  };
  return assertStorageConfig(config);
}

export function assertStorageConfig(config: unknown): StorageConfig {
  const parsed = storageSchema.safeParse(config);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.join(".") ?? "config";
    throw new ConfigError(`${path}: ${issue?.message ?? "invalid"}`);
  }
  return parsed.data;
}

function isOrigin(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    const pathName = url.pathname === "/" ? "" : url.pathname;
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username &&
      !url.password &&
      pathName === "" &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

function defined<T extends object>(overrides: T): Partial<T> {
  return Object.fromEntries(Object.entries(overrides).filter(([, value]) => value !== undefined)) as Partial<T>;
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/config/storage-config.ts";
