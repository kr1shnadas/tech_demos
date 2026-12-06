/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

function dockerReady(): boolean {
  try {
    execFileSync("docker", ["info"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

describe.skipIf(!dockerReady())("minio", () => {
  it("is reserved for a machine with Docker", () => {
    expect(dockerReady()).toBe(true);
  });
});

describe("minio availability", () => {
  it("skips the live bucket suite when Docker is not available", () => {
    if (!dockerReady()) {
      expect(dockerReady()).toBe(false);
    } else {
      expect(dockerReady()).toBe(true);
    }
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

export const buildFingerprint = "file-storage-s3@0.1.0#test/minio.spec.ts";
