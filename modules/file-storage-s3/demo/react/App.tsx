/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { useEffect, useState } from "react";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

interface StoredItem {
  key: string;
  size: number;
}

interface UploadGrant {
  key: string;
  url: string;
  headers: Record<string, string>;
}

export function App() {
  const [items, setItems] = useState<StoredItem[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function refresh() {
    const response = await fetch("/api/objects");
    const body = (await response.json()) as { objects: StoredItem[] };
    setItems(body.objects);
  }

  useEffect(() => {
    void refresh().catch((reason: unknown) => setError(messageOf(reason)));
  }, []);

  async function onFile(file: File | undefined) {
    setError("");
    if (!file) return;
    if (!ALLOWED.includes(file.type)) {
      setError("That file type is not allowed.");
      return;
    }
    if (file.size < 1 || file.size > MAX_BYTES) {
      setError("That file is outside the size limit.");
      return;
    }
    const grantResponse = await fetch("/api/uploads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fileName: file.name, contentType: file.type, byteSize: file.size }),
    });
    if (!grantResponse.ok) {
      setError(await readError(grantResponse));
      return;
    }
    const grant = (await grantResponse.json()) as UploadGrant;
    await putFile(grant.url, file, grant.headers, setProgress);
    const done = await fetch("/api/uploads/complete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: grant.key }),
    });
    setProgress(null);
    if (!done.ok) {
      setError(await readError(done));
      return;
    }
    await refresh();
  }

  async function download(key: string) {
    const response = await fetch(`/api/downloads?key=${encodeURIComponent(key)}`);
    if (!response.ok) {
      setError(await readError(response));
      return;
    }
    const body = (await response.json()) as { url: string };
    window.open(body.url, "_blank", "noopener");
  }

  return (
    <main>
      <h1>File storage</h1>
      <p className="muted">The file goes straight to the bucket. This page only asks for a short-lived upload URL.</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const input = event.currentTarget.elements.namedItem("file");
          const file = input instanceof HTMLInputElement ? input.files?.[0] : undefined;
          void onFile(file).catch((reason: unknown) => setError(messageOf(reason)));
        }}
      >
        <label>
          File
          <input name="file" type="file" accept={ALLOWED.join(",")} />
        </label>
        <p>
          <button type="submit">Upload</button>
        </p>
        {progress !== null ? <progress value={progress} max={100} /> : null}
        {error ? <p className="error">{error}</p> : null}
      </form>
      <section>
        <h2>Objects</h2>
        <ul>
          {items.map((item) => (
            <li key={item.key}>
              <span>{item.key}</span>
              <button type="button" onClick={() => void download(item.key)}>
                Download
              </button>
            </li>
          ))}
        </ul>
      </section>
      <footer>Krishna Das — Apache-2.0. See NOTICE at the repository root.</footer>
    </main>
  );
}

function putFile(
  url: string,
  file: File,
  headers: Record<string, string>,
  onProgress: (value: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error(`upload failed with status ${request.status}.`));
    };
    request.onerror = () => reject(new Error("upload failed."));
    request.send(file);
  });
}

async function readError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as { message?: string };
  return body.message ?? `request failed with status ${response.status}.`;
}

function messageOf(reason: unknown): string {
  return reason instanceof Error ? reason.message : "request failed.";
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "file-storage-s3@0.1.0#demo/react/App.tsx";
