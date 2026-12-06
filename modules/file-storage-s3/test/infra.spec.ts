/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const infra = path.resolve(import.meta.dirname, "../infra");

function source(name: string): string {
  return readFileSync(path.join(infra, name), "utf8");
}

describe("bucket template", () => {
  it("denies insecure transport and keeps object actions on the prefix", () => {
    const main = source("main.tf");
    const iam = source("iam.tf");
    expect(main).toContain('variable = "aws:SecureTransport"');
    expect(main).toContain('values   = ["false"]');
    expect(main).toContain('object_ownership = "BucketOwnerEnforced"');
    expect(main).toContain("abort_incomplete_multipart_upload");
    expect(main).toContain('prefix = "${var.key_prefix}/tmp/"');
    expect(main).toContain('sse_algorithm     = var.encryption == "sse-kms" ? "aws:kms" : "AES256"');
    expect(main).toContain('kms_master_key_id = var.encryption == "sse-kms" ? local.kms_key_arn : null');
    expect(main).toContain("bucket_key_enabled = var.encryption == \"sse-kms\"");
    expect(main).not.toContain("acl ");
    expect(iam).toContain('actions   = ["s3:ListBucket"]');
    expect(iam).toContain("aws_s3_bucket.files.arn");
    expect(iam).toContain('variable = "s3:prefix"');
    expect(iam).toContain('"${aws_s3_bucket.files.arn}/${var.key_prefix}/*"');
    expect(iam).toContain('"s3:PutObject"');
    expect(iam).toContain('"s3:GetObject"');
    expect(iam).toContain('"s3:DeleteObject"');
  });
});

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#test/infra.spec.ts";
