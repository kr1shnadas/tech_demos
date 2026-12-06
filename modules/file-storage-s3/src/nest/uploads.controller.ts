/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
  Query,
} from "@nestjs/common";
import { NotFoundError, RequestError } from "../errors.js";
import type { FileService } from "../storage/file-service.js";
import { FILE_SERVICE } from "./tokens.js";

@Controller()
export class UploadsController {
  constructor(@Inject(FILE_SERVICE) private readonly files: FileService) {}

  @Post("api/uploads")
  @HttpCode(201)
  async requestUpload(@Body() body: unknown) {
    const input = readUpload(body);
    try {
      return await this.files.requestUpload(input);
    } catch (error) {
      rethrow(error);
    }
  }

  @Post("api/uploads/complete")
  async complete(@Body() body: unknown) {
    const key = readKey(body);
    try {
      return await this.files.completeUpload(key);
    } catch (error) {
      rethrow(error);
    }
  }

  @Get("api/downloads")
  async download(@Query("key") key: string | undefined) {
    if (!key?.trim()) throw new BadRequestException("key is required.");
    try {
      return await this.files.requestDownload(key.trim());
    } catch (error) {
      rethrow(error);
    }
  }

  @Delete("api/objects")
  @HttpCode(204)
  async remove(@Query("key") key: string | undefined) {
    if (!key?.trim()) throw new BadRequestException("key is required.");
    try {
      await this.files.remove(key.trim());
    } catch (error) {
      rethrow(error);
    }
  }

  @Get("api/objects")
  async list(@Query("prefix") prefix: string | undefined) {
    try {
      return { objects: await this.files.list(prefix) };
    } catch (error) {
      rethrow(error);
    }
  }

  @Get("health/live")
  live() {
    return { status: "ok" };
  }
}

function readUpload(body: unknown): { fileName: string; contentType: string; byteSize: number } {
  const record = objectBody(body);
  const fileName = readString(record.fileName, "fileName");
  const contentType = readString(record.contentType, "contentType");
  if (typeof record.byteSize !== "number" || !Number.isInteger(record.byteSize)) {
    throw new BadRequestException("byteSize must be an integer.");
  }
  return { fileName, contentType, byteSize: record.byteSize };
}

function readKey(body: unknown): string {
  return readString(objectBody(body).key, "key");
}

function objectBody(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new BadRequestException("body must be an object.");
  }
  return body as Record<string, unknown>;
}

function readString(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) throw new BadRequestException(`${label} is required.`);
  return value.trim();
}

function rethrow(error: unknown): never {
  if (error instanceof NotFoundError) throw new NotFoundException(error.message);
  if (error instanceof RequestError) throw new BadRequestException(error.message);
  throw error;
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/nest/uploads.controller.ts";
