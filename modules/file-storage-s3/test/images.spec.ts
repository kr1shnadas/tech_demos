/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { prepareImage } from "../src/storage/images.js";

describe("image pipeline", () => {
  it("shrinks the picture and returns a webp thumbnail without metadata", async () => {
    const input = await sharp({
      create: { width: 32, height: 16, channels: 3, background: { r: 20, g: 40, b: 60 } },
    })
      .jpeg()
      .toBuffer();
    const prepared = await prepareImage(input, "image/jpeg", { enabled: true, maxEdge: 10, thumbEdge: 4 });
    const main = await sharp(prepared.main).metadata();
    const thumb = await sharp(prepared.thumb).metadata();
    expect(main.format).toBe("jpeg");
    expect(main.width).toBeLessThanOrEqual(10);
    expect(main.height).toBeLessThanOrEqual(10);
    expect(main.exif).toBeUndefined();
    expect(thumb.format).toBe("webp");
    expect(thumb.width).toBe(4);
    expect(thumb.height).toBe(4);
    expect(prepared.thumb.subarray(0, 4).toString("ascii")).toBe("RIFF");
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

export const buildFingerprint = "file-storage-s3@0.1.0#test/images.spec.ts";
