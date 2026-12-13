/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { readFileSync } from "node:fs";
import { CreateBucketCommand, PutBucketCorsCommand, S3Client } from "@aws-sdk/client-s3";

const endpoint = process.env.STORAGE_ENDPOINT ?? "http://127.0.0.1:9000";
const bucket = process.env.STORAGE_BUCKET ?? "files";
const client = new S3Client({
  region: process.env.STORAGE_REGION ?? "us-east-1",
  endpoint,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.STORAGE_ACCESS_KEY_ID ?? "minio",
    secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY ?? "minio12345",
  },
});

await waitUntilLive(endpoint);
await ensureBucket(client, bucket);
await applyCors(client, bucket);
console.log("bucket ready");

async function waitUntilLive(url: string): Promise<void> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const response = await fetch(`${url}/minio/health/live`);
      if (response.ok) return;
    } catch {
      // The server is still opening the port.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("object storage did not become ready.");
}

async function ensureBucket(store: S3Client, name: string): Promise<void> {
  try {
    await store.send(new CreateBucketCommand({ Bucket: name }));
  } catch (error) {
    const code = errorName(error);
    if (code === "BucketAlreadyOwnedByYou" || code === "BucketAlreadyExists") return;
    throw error;
  }
}

async function applyCors(store: S3Client, name: string): Promise<void> {
  const rules = JSON.parse(readFileSync(new URL("./cors.json", import.meta.url), "utf8")) as Array<{
    AllowedOrigin: string[];
    AllowedMethod: string[];
    AllowedHeader: string[];
    ExposeHeader: string[];
  }>;
  const rule = rules[0];
  if (!rule) throw new Error("cors file is empty.");
  await store.send(
    new PutBucketCorsCommand({
      Bucket: name,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: rule.AllowedOrigin,
            AllowedMethods: rule.AllowedMethod,
            AllowedHeaders: rule.AllowedHeader,
            ExposeHeaders: rule.ExposeHeader,
          },
        ],
      },
    }),
  );
}

function errorName(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  const record = error as { name?: string; Code?: string };
  return record.name ?? record.Code ?? "";
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#deploy/bootstrap.ts";
