/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { Transform } from "class-transformer";
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

function trimString({ value }: { value: unknown }): unknown {
  return typeof value === "string" ? value.trim() : value;
}

export class UploadBody {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  fileName!: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  contentType!: string;

  @IsInt()
  @Min(1)
  @Max(5_368_709_120)
  byteSize!: number;
}

export class CompleteBody {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1024)
  key!: string;
}

export class KeyQuery {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1024)
  key!: string;
}

export class ListQuery {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(256)
  prefix?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  continuationToken?: string;
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/nest/uploads.dto.ts";
