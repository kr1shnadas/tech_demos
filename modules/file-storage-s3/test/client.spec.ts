/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { describe, expect, it } from "vitest";
import { collectObjects, readLimits } from "../demo/react/list.js";
import { postObject, type FormBody, type UploadTransport } from "../demo/react/upload.js";

class RecordingForm implements FormBody {
  readonly names: string[] = [];

  append(name: string): void {
    this.names.push(name);
  }
}

class RecordingRequest implements UploadTransport {
  readonly headers: [string, string][] = [];
  status = 204;
  aborted = false;
  completeOnSend = true;
  upload = { onprogress: null as UploadTransport["upload"]["onprogress"] };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;

  open(): void {}

  setRequestHeader(name: string, value: string): void {
    this.headers.push([name, value]);
  }

  send(): void {
    this.upload.onprogress?.({ lengthComputable: true, loaded: 4, total: 8 });
    if (this.completeOnSend) this.onload?.();
  }

  abort(): void {
    this.aborted = true;
    this.onabort?.();
  }
}

describe("uploader", () => {
  it("posts the form fields before the file and does not set a content type header", async () => {
    const form = new RecordingForm();
    const request = new RecordingRequest();
    const progress: number[] = [];
    await postObject({
      grant: {
        url: "http://127.0.0.1:9000/files",
        method: "POST",
        headers: { "content-type": "image/png", "x-extra": "1" },
        fields: { "Content-Type": "image/png", key: "files/2026/12/abc.png" },
      },
      file: new Blob([Uint8Array.from([1, 2, 3, 4])], { type: "image/png" }),
      fileName: "a.png",
      onProgress: (value) => progress.push(value),
      createForm: () => form,
      createRequest: () => request,
    });
    expect(form.names).toEqual(["Content-Type", "key", "file"]);
    expect(request.headers).toEqual([["x-extra", "1"]]);
    expect(progress).toEqual([50]);
  });

  it("aborts the request and reports a failed status", async () => {
    const request = new RecordingRequest();
    request.completeOnSend = false;
    const controller = new AbortController();
    const pending = postObject({
      grant: {
        url: "http://127.0.0.1:9000/files",
        method: "POST",
        headers: {},
        fields: { key: "files/2026/12/abc.png" },
      },
      file: new Blob(["a"]),
      fileName: "a.png",
      onProgress: () => undefined,
      signal: controller.signal,
      createForm: () => new RecordingForm(),
      createRequest: () => request,
    });
    controller.abort();
    await expect(pending).rejects.toThrow(/aborted/);
    expect(request.aborted).toBe(true);

    const failed = new RecordingRequest();
    failed.status = 403;
    failed.send = () => failed.onload?.();
    await expect(
      postObject({
        grant: {
          url: "http://127.0.0.1:9000/files",
          method: "POST",
          headers: {},
          fields: { key: "files/2026/12/abc.png" },
        },
        file: new Blob(["a"]),
        fileName: "a.png",
        onProgress: () => undefined,
        createForm: () => new RecordingForm(),
        createRequest: () => failed,
      }),
    ).rejects.toThrow(/403/);
  });

  it("follows a continuation token and stops at the page cap", async () => {
    const pages = [
      { objects: [{ key: "files/a.png", size: 1 }], continuationToken: "next" },
      { objects: [{ key: "files/b.png", size: 2 }] },
    ];
    const seen: Array<string | undefined> = [];
    const objects = await collectObjects(async (token) => {
      seen.push(token);
      const page = pages.shift();
      if (!page) throw new Error("missing page");
      return page;
    });
    expect(seen).toEqual([undefined, "next"]);
    expect(objects.map((item) => item.key)).toEqual(["files/a.png", "files/b.png"]);

    const stuck = await collectObjects(async () => ({ objects: [{ key: "files/a.png", size: 1 }], continuationToken: "again" }), 2);
    expect(stuck).toHaveLength(2);
  });

  it("uses the server size cap instead of a hard coded one", () => {
    expect(readLimits({ maxBytes: 2048, allowedMimeTypes: ["image/png"] })).toEqual({
      maxBytes: 2048,
      allowedMimeTypes: ["image/png"],
    });
    expect(() => readLimits({ maxBytes: "2048", allowedMimeTypes: ["image/png"] })).toThrow(/limits/);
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

export const buildFingerprint = "file-storage-s3@0.1.0#test/client.spec.ts";
