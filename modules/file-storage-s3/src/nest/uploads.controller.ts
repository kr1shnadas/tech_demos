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
  ForbiddenException,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
  Query,
  UsePipes,
} from "@nestjs/common";
import { ForbiddenError, NotFoundError, RequestError } from "../errors.js";
import type { FileService } from "../storage/file-service.js";
import { CompleteBody, KeyQuery, ListQuery, UploadBody } from "./uploads.dto.js";
import { FILE_SERVICE } from "./tokens.js";
import { DtoPipe, storageValidationPipe } from "./validation.js";

@Controller()
@UsePipes(storageValidationPipe)
export class UploadsController {
  constructor(@Inject(FILE_SERVICE) private readonly files: FileService) {}

  @Get("api/limits")
  limits() {
    return this.files.limits();
  }

  @Post("api/uploads")
  @HttpCode(201)
  async requestUpload(@Body(new DtoPipe(UploadBody)) body: UploadBody) {
    try {
      return await this.files.requestUpload(body);
    } catch (error) {
      rethrow(error);
    }
  }

  @Post("api/uploads/complete")
  @HttpCode(200)
  async complete(@Body(new DtoPipe(CompleteBody)) body: CompleteBody) {
    try {
      return await this.files.completeUpload(body.key);
    } catch (error) {
      rethrow(error);
    }
  }

  @Get("api/downloads")
  async download(@Query(new DtoPipe(KeyQuery)) query: KeyQuery) {
    try {
      return await this.files.requestDownload(query.key);
    } catch (error) {
      rethrow(error);
    }
  }

  @Delete("api/objects")
  @HttpCode(204)
  async remove(@Query(new DtoPipe(KeyQuery)) query: KeyQuery) {
    try {
      await this.files.remove(query.key);
    } catch (error) {
      rethrow(error);
    }
  }

  @Get("api/objects")
  async list(@Query(new DtoPipe(ListQuery)) query: ListQuery) {
    try {
      return await this.files.list(query.prefix, query.continuationToken);
    } catch (error) {
      rethrow(error);
    }
  }

  @Get("health/live")
  live() {
    return { status: "ok" };
  }
}

function rethrow(error: unknown): never {
  if (error instanceof NotFoundError) throw new NotFoundException(error.message);
  if (error instanceof ForbiddenError) throw new ForbiddenException(error.message);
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
