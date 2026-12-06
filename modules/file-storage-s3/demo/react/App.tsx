/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { useEffect, useRef, useState } from "react";
import { collectObjects, readLimits, type ListedObject } from "./list.js";
import { postObject, type UploadFields } from "./upload.js";

export function App() {
  const [items, setItems] = useState<ListedObject[]>([]);
  const [limits, setLimits] = useState<{ maxBytes: number; allowedMimeTypes: string[] } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  async function refresh() {
    const objects = await collectObjects(async (token) => {
      const url = token ? `/api/objects?continuationToken=${encodeURIComponent(token)}` : "/api/objects";
      const response = await fetch(url);
      if (!response.ok) throw new Error(await readError(response));
      return (await response.json()) as { objects: ListedObject[]; continuationToken?: string };
    });
    setItems(objects);
  }

  useEffect(() => {
    void fetch("/api/limits")
      .then(async (response) => {
        if (!response.ok) throw new Error(await readError(response));
        setLimits(readLimits(await response.json()));
      })
      .catch((reason: unknown) => setError(messageOf(reason)));
    void refresh().catch((reason: unknown) => setError(messageOf(reason)));
    return () => abortRef.current?.abort();
  }, []);

  async function onFile(file: File | undefined) {
    setError("");
    if (!file || !limits) return;
    if (!limits.allowedMimeTypes.includes(file.type)) {
      setError("That file type is not allowed.");
      return;
    }
    if (file.size < 1 || file.size > limits.maxBytes) {
      setError("That file is outside the size limit.");
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(0);
    try {
      const grantResponse = await fetch("/api/uploads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fileName: file.name, contentType: file.type, byteSize: file.size }),
        signal: controller.signal,
      });
      if (!grantResponse.ok) {
        setError(await readError(grantResponse));
        return;
      }
      const grant = (await grantResponse.json()) as UploadFields & { key: string };
      await postObject({
        grant,
        file,
        fileName: file.name,
        onProgress: setProgress,
        signal: controller.signal,
      });
      const done = await fetch("/api/uploads/complete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key: grant.key }),
        signal: controller.signal,
      });
      if (!done.ok) {
        setError(await readError(done));
        return;
      }
      await refresh();
    } finally {
      if (abortRef.current === controller) setProgress(null);
    }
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
          <input name="file" type="file" accept={limits?.allowedMimeTypes.join(",") ?? ""} disabled={!limits} />
        </label>
        <p>
          <button type="submit" disabled={!limits || progress !== null}>
            Upload
          </button>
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

async function readError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as { message?: unknown };
  if (Array.isArray(body.message)) return body.message.map(String).join(" ");
  if (typeof body.message === "string" && body.message) return body.message;
  return `request failed with status ${response.status}.`;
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
