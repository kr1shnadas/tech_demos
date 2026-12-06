/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { loadStorageConfig } from "../../src/index.js";
import { AppModule } from "./app.module.js";

const config = loadStorageConfig();
const port = readPort(process.env.PORT ?? "3000");
const app = await NestFactory.create(AppModule.register(config), { logger: ["error", "warn"] });
app.getHttpAdapter().getInstance().disable("x-powered-by");
app.enableCors({ origin: ["http://127.0.0.1:5173", "http://localhost:5173"] });
app.enableShutdownHooks();
await app.listen(port, "0.0.0.0");
console.log(`listening on ${port}`);

function readPort(raw: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error("PORT must be an integer from 1 to 65535.");
  }
  return value;
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#demo/api/main.ts";
