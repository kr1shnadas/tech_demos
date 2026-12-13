/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { describe, expect, it } from "vitest";
import { assertKeyInPrefix, assertObjectKey, buildObjectKey, contentDisposition, sanitizeStem, thumbKey } from "../src/keys/object-key.js";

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
    expect(() => assertKeyInPrefix("files/%2e%2e/secret", "files")).toThrow(/not valid/);
    expect(() => assertKeyInPrefix("files-other/2026/12/id.pdf", "files")).toThrow(/outside the prefix/);
    expect(() => assertObjectKey("files/2026/12/id.pdf", "files")).not.toThrow();
    expect(() => assertObjectKey("files/not-issued", "files")).toThrow(/not valid/);
  });

  it("keeps unicode, long names, and a second extension out of the object path", () => {
    expect(sanitizeStem("фото.png")).toBe("");
    expect(sanitizeStem(`${"a".repeat(80)}.png`)).toHaveLength(40);
    const key = buildObjectKey({
      prefix: "files",
      contentType: "image/jpeg",
      fileName: "shell.php.jpg",
      now,
      id: "id1",
    });
    expect(key.endsWith(".jpg")).toBe(true);
    expect(key.includes(".php")).toBe(false);
    const thumb = thumbKey("files/2026/12/id1.jpg");
    expect(thumb).toBe("files/2026/12/id1.thumb.webp");
    expect(thumb).not.toBe("files/2026/12/id1.jpg");
    expect(() => thumbKey("files/2026/12/id1")).toThrow(/collides/);
    expect(contentDisposition('files/2026/12/id"\r\n.jpg')).toBe('attachment; filename="id_.jpg"');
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
