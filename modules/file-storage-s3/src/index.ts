/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

export { moduleVersion } from "./credit.js";
export {
  assertStorageConfig,
  defaultStorageConfig,
  defineStorageConfig,
  storageSchema,
  type ImageSettings,
  type StorageConfig,
  type StorageConfigOverrides,
} from "./config/storage-config.js";
export { loadEnvFile, loadStorageConfig } from "./config/load-config.js";
export { ConfigError, ForbiddenError, NotFoundError, RequestError } from "./errors.js";
export {
  assertKeyInPrefix,
  buildObjectKey,
  extensionFor,
  normalizeMime,
  sanitizeStem,
  thumbKey,
} from "./keys/object-key.js";
export { isImageType, prepareImage, type PreparedImage } from "./storage/images.js";
export { FileService, type UploadGrant, type UploadRequest } from "./storage/file-service.js";
export { createS3Client, S3ObjectStore } from "./storage/s3-store.js";
export type {
  ObjectHead,
  ObjectStore,
  PutTarget,
  SignedRequest,
  StoredObject,
} from "./storage/types.js";
export { StorageModule, type StorageModuleOptions } from "./nest/storage.module.js";
export { FILE_SERVICE, STORAGE_CONFIG } from "./nest/tokens.js";

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/index.ts";
