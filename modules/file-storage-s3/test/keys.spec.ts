/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { describe, expect, it } from "vitest";
import { assertKeyInPrefix, buildObjectKey, sanitizeStem } from "../src/keys/object-key.js";

const now = new Date("2026-12-06T12:00:00.000Z");

describe("object keys", () => {
  it("namespaces a sanitized name under year and month", () => {
    const key = buildObjectKey({
      prefix: "files",
      contentType: "image/jpeg",
      fileName: "../Photos/My Cat.JPG",
      now,
      id: "abc-123",
    });
    expect(key).toBe("files/2026/12/abc-123-my-cat.jpg");
    expect(sanitizeStem("../Photos/My Cat.JPG")).toBe("my-cat");
  });

  it("uses the media type for the extension", () => {
    const key = buildObjectKey({
      prefix: "files",
      contentType: "application/pdf; charset=binary",
      fileName: "report.exe",
      now,
      id: "id1",
    });
    expect(key.endsWith(".pdf")).toBe(true);
    expect(key.includes("exe")).toBe(false);
  });

  it("rejects a key that leaves the prefix", () => {
    expect(() => assertKeyInPrefix("other/2026/12/id.pdf", "files")).toThrow(/outside the prefix/);
    expect(() => assertKeyInPrefix("files/../secret", "files")).toThrow(/not valid/);
    expect(() => assertKeyInPrefix("files/2026/12/id.pdf", "files")).not.toThrow();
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

export const buildFingerprint = "file-storage-s3@0.1.0#test/keys.spec.ts";
