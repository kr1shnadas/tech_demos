/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

export interface UploadFields {
  url: string;
  method: "POST" | "GET";
  headers: Record<string, string>;
  fields?: Record<string, string>;
}

export interface FormBody {
  append(name: string, value: Blob | string, fileName?: string): void;
}

export interface UploadTransport {
  open(method: string, url: string): void;
  setRequestHeader(name: string, value: string): void;
  send(body: FormData): void;
  abort(): void;
  status: number;
  upload: {
    onprogress: ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null;
  };
  onload: (() => void) | null;
  onerror: (() => void) | null;
  onabort: (() => void) | null;
}

export function postObject(input: {
  grant: UploadFields;
  file: Blob;
  fileName: string;
  onProgress: (value: number) => void;
  signal?: AbortSignal;
  createForm?: () => FormBody;
  createRequest?: () => UploadTransport;
}): Promise<void> {
  const fields = input.grant.fields;
  if (!fields) return Promise.reject(new Error("upload fields are missing."));
  if (input.grant.method !== "POST") return Promise.reject(new Error("upload method is not POST."));
  if (input.signal?.aborted) return Promise.reject(new Error("upload aborted."));

  const form = input.createForm?.() ?? new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  form.append("file", input.file, input.fileName);

  const request = input.createRequest?.() ?? new XMLHttpRequest();
  return new Promise((resolve, reject) => {
    const fail = (error: Error) => reject(error);
    input.signal?.addEventListener("abort", () => {
      request.abort();
    });
    request.open("POST", input.grant.url);
    for (const [name, value] of Object.entries(input.grant.headers)) {
      if (name.toLowerCase() === "content-type") continue;
      request.setRequestHeader(name, value);
    }
    request.upload.onprogress = (event: { lengthComputable: boolean; loaded: number; total: number }) => {
      if (event.lengthComputable && event.total > 0) {
        input.onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else fail(new Error(`upload failed with status ${request.status}.`));
    };
    request.onerror = () => fail(new Error("upload failed."));
    request.onabort = () => fail(new Error("upload aborted."));
    request.send(form as FormData);
  });
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#demo/react/upload.ts";
