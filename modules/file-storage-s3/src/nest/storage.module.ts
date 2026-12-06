/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import "reflect-metadata";
import { Module, type DynamicModule } from "@nestjs/common";
import type { StorageConfig } from "../config/storage-config.js";
import { FileService } from "../storage/file-service.js";
import { createS3Client, S3ObjectStore } from "../storage/s3-store.js";
import type { ObjectStore } from "../storage/types.js";
import { FILE_SERVICE, STORAGE_CONFIG } from "./tokens.js";
import { UploadsController } from "./uploads.controller.js";

export interface StorageModuleOptions {
  config: StorageConfig;
  store?: ObjectStore;
}

@Module({})
export class StorageModule {
  static register(options: StorageModuleOptions): DynamicModule {
    const store = options.store ?? new S3ObjectStore(createS3Client(options.config), options.config.bucket);
    const files = new FileService(options.config, store);
    return {
      module: StorageModule,
      controllers: [UploadsController],
      providers: [
        { provide: STORAGE_CONFIG, useValue: options.config },
        { provide: FILE_SERVICE, useValue: files },
      ],
      exports: [STORAGE_CONFIG, FILE_SERVICE],
    };
  }
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/nest/storage.module.ts";
