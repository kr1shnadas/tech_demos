/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { RequestError } from "../src/errors.js";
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

  it("applies the orientation tag and rejects a file that is not a picture", async () => {
    const wide = await sharp({
      create: { width: 32, height: 10, channels: 3, background: { r: 9, g: 9, b: 9 } },
    })
      .jpeg()
      .toBuffer();
    const turned = await sharp(wide).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const prepared = await prepareImage(turned, "image/jpeg", { enabled: true, maxEdge: 100, thumbEdge: 8 });
    const main = await sharp(prepared.main).metadata();
    expect(main.height).toBeGreaterThan(main.width ?? 0);
    expect(main.exif).toBeUndefined();
    await expect(prepareImage(Buffer.from("not a picture"), "image/jpeg", { enabled: true, maxEdge: 100, thumbEdge: 8 })).rejects.toBeInstanceOf(RequestError);
    await expect(prepareImage(hugeHeader(), "image/png", { enabled: true, maxEdge: 100, thumbEdge: 8 })).rejects.toBeInstanceOf(RequestError);
  });
});

function hugeHeader(): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const data = Buffer.alloc(13);
  data.writeUInt32BE(50_000, 0);
  data.writeUInt32BE(50_000, 4);
  data[8] = 8;
  data[9] = 2;
  return Buffer.concat([signature, chunk("IHDR", data)]);
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([length, typeBuf, data, crc]);
}

function crc32(bytes: Buffer): number {
  let crc = 0xff_ff_ff_ff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xed_b8_83_20 : 0);
    }
  }
  return (crc ^ 0xff_ff_ff_ff) >>> 0;
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#test/images.spec.ts";
