/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { BadRequestException, Injectable, ValidationPipe, type PipeTransform } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { validate, type ValidationError } from "class-validator";

export const storageValidationPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: false },
});

/**
 * Validates a DTO without relying on design:paramtypes.
 * The dev runner does not emit that metadata, so the stock pipe would skip the body.
 */
@Injectable()
export class DtoPipe<T extends object> implements PipeTransform {
  constructor(private readonly type: new () => T) {}

  async transform(value: unknown): Promise<T> {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new BadRequestException("body must be an object.");
    }
    const instance = plainToInstance(this.type, value);
    const errors = await validate(instance, { whitelist: true, forbidNonWhitelisted: true });
    if (errors.length > 0) throw new BadRequestException(messagesOf(errors));
    return instance;
  }
}

function messagesOf(errors: ValidationError[]): string[] {
  const messages = errors.flatMap((error) => [
    ...Object.values(error.constraints ?? {}),
    ...messagesOf(error.children ?? []),
  ]);
  return messages.length > 0 ? messages : ["request is not valid."];
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#src/nest/validation.ts";
