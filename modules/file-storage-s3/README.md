<!--
SPDX-License-Identifier: Apache-2.0
Copyright 2026 Krishna Das
See NOTICE at the repository root.
-->

# S3 file storage

A desk used to accept the file in the request body and write it to disk on the API host. A large PDF stalled the process, and a public bucket once left a scan on the open internet. This module keeps the bucket private. The browser uploads straight to S3 with a short-lived URL. The API checks the size and the media type before it signs that URL, and checks the stored object again after the upload.

## Overview

The package is a NestJS API plus a small React page. Keys look like `files/2026/12/<id>-<stem>.<ext>`. The extension comes from the media type, not from the caller's file name. The name is reduced to a short stem so a path such as `../Photos/My Cat.JPG` cannot leave the prefix.

An optional image step runs on confirm. It resizes the picture, writes a WebP thumbnail, and drops camera metadata. It stays off until `images.enabled` is true.

## Setup

From this directory, with Node.js 20 or newer and Docker:

```bash
pnpm demo
```

`pnpm demo` waits until MinIO is healthy, creates the bucket, then starts the API and the page.

| Process | URL |
| --- | --- |
| Page | http://127.0.0.1:5173 |
| API | http://127.0.0.1:3000 |
| MinIO API | http://127.0.0.1:9000 |
| MinIO console | http://127.0.0.1:9001 |

The console user is `minio` / `minio12345`. The bucket is `files`. The compose file uses `pgsty/silo`, a public S3-compatible server image, because the community image is no longer on a public registry. Copy `.env.example` to `.env` in this directory when you want a different bucket or a real AWS endpoint. Values already set in the environment win over the file.

From the repository root:

```bash
pnpm install
pnpm --filter @krishnadas/file-storage-s3 demo
```

Tests do not need MinIO. A live bucket test runs only when Docker answers `docker info`.

```bash
pnpm --filter @krishnadas/file-storage-s3 test
```

Stop MinIO with `docker compose down` from this directory.

## Usage

The package name is `@krishnadas/file-storage-s3`. It is a private workspace package, so it is not on a public registry. In another package in this repository, depend on it and install from the root:

```json
{
  "dependencies": {
    "@krishnadas/file-storage-s3": "workspace:*"
  }
}
```

```bash
pnpm install
```

Node.js 20 or newer. The export map points at `src/index.ts`, so the project that imports it has to compile that TypeScript. The demo uses `tsx`.

To use the module in a different repository, copy `modules/file-storage-s3` and point the dependency at that folder (`workspace:*` or `file:`). Keep the license header on the copied files, and keep the repository [LICENSE](../../LICENSE) and [NOTICE](../../NOTICE) with the copy.

### Local MinIO

`pnpm demo` waits until the server is healthy, then `deploy/bootstrap.ts` creates the bucket and sets a CORS rule for `http://127.0.0.1:5173` and `http://localhost:5173`. The API then signs URLs against `http://127.0.0.1:9000` with path-style addressing.

```ts
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { StorageModule, defineStorageConfig } from "@krishnadas/file-storage-s3";

const storageConfig = defineStorageConfig({
  endpoint: "http://127.0.0.1:9000",
  accessKeyId: "minio",
  secretAccessKey: "minio12345",
  images: { enabled: true },
});

@Module({
  imports: [StorageModule.register({ config: storageConfig })],
})
export class AppModule {}

const app = await NestFactory.create(AppModule, { logger: false });
await app.listen(3000);
```

`GET /api/limits` returns the size cap and the media types the page should enforce. `POST /api/uploads` takes `{ fileName, contentType, byteSize }` and returns `{ key, url, method, fields, headers, expiresAt }`. The browser POSTs a form to `url`: every field from `fields`, then the file last. `headers` stays empty, because the signature lives in the form. `POST /api/uploads/complete` takes `{ key }`, heads the object, compares the leading bytes with the declared type, and deletes the object when the size, the type, or the bytes are outside the rules. `GET /api/downloads?key=` returns a download URL that asks the browser to save the file. `GET /api/objects?prefix=&continuationToken=` lists at most 100 keys under the configured prefix. `DELETE /api/objects?key=` removes the object and its thumbnail when one exists.

### Real AWS

Leave `endpoint` unset. Set `STORAGE_BUCKET`, `STORAGE_REGION`, and the usual AWS credential chain (or `STORAGE_ACCESS_KEY_ID` and `STORAGE_SECRET_ACCESS_KEY`). `forcePathStyle` stays false. An endpoint override, used for MinIO, requires path-style addressing and must be an origin with no path. Apply `infra/` so the bucket is private, encrypted, and limited to the key prefix. Point `uploader_origins` at the page origin so the browser can upload.

```bash
terraform -chdir=infra init
terraform -chdir=infra apply -var bucket_name=study-files
```

## Config reference

`defineStorageConfig` merges overrides onto the defaults. Nested `images` merges field by field, so setting `images.enabled` keeps the edge lengths. `loadStorageConfig()` does the same from the environment, and reads a `.env` file in the working directory when one is present.

| Field | Type | Default | Meaning |
| --- | --- | --- | --- |
| `bucket` | `string` | `files` | Bucket name |
| `region` | `string` | `us-east-1` | Signing region |
| `endpoint` | `string` or unset | unset | Override for MinIO. Unset talks to AWS |
| `forcePathStyle` | `boolean` | `false`, or `true` when `endpoint` is set | Path-style URLs. Required for MinIO |
| `keyPrefix` | `string` | `files` | First segment of every key |
| `maxBytes` | `number` | `10485760` | Largest accepted object |
| `allowedMimeTypes` | `string[]` | jpeg, png, webp, pdf | Types the API will sign and keep |
| `uploadUrlTtlSeconds` | `number` | `900` | Lifetime of an upload URL |
| `downloadUrlTtlSeconds` | `number` | `300` | Lifetime of a download URL |
| `images.enabled` | `boolean` | `false` | Resize, thumbnail, and metadata drop on confirm |
| `images.maxEdge` | `number` | `1600` | Longest side of the stored picture |
| `images.thumbEdge` | `number` | `320` | Thumbnail square, WebP |
| `accessKeyId` | `string` or unset | unset | Static key. Unset uses the default credential chain |
| `secretAccessKey` | `string` or unset | unset | Paired with the access key |

Environment variables: `STORAGE_BUCKET`, `STORAGE_REGION`, `STORAGE_ENDPOINT`, `STORAGE_FORCE_PATH_STYLE`, `STORAGE_KEY_PREFIX`, `STORAGE_MAX_BYTES`, `STORAGE_ALLOWED_MIME` (comma-separated), `STORAGE_UPLOAD_TTL_SECONDS`, `STORAGE_DOWNLOAD_TTL_SECONDS`, `STORAGE_IMAGES`, `STORAGE_IMAGE_MAX_EDGE`, `STORAGE_THUMB_EDGE`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`. `PORT` selects the API port and defaults to 3000.

## Architecture

The bucket stays private. A presigned POST is a capability for one object, one media type, one exact length, and a few minutes. A plain PUT signature cannot pin the length: that header is not part of the signature, so a caller could upload a different body. The form policy rejects that upload before the object is stored. The API still does not hold the bytes of a normal upload, so a large file does not occupy a request worker. Confirm is the second check. It heads the object, reads a short prefix of the body, and deletes the object when the stored type, the size, or the leading bytes disagree. The download URL sets `Content-Disposition` to `attachment` so the browser saves the file.

Keys are not the caller's path. `buildObjectKey` keeps a year and a month, a random id, and a stem made of letters and digits. Confirm, download, delete, and list refuse a key that leaves the prefix, including a percent-encoded `..`. A key also has to match the shape this module issues. Active types such as HTML and SVG are rejected even if a caller asks for them.

The image step is off by default. Turning it on means confirm downloads the object (capped at the size limit and at a pixel limit), applies the orientation tag, resizes it, writes a WebP thumbnail under a different key, and stores both. A second confirm of the same object does not run that step again. A file that is not a picture returns a client error and is deleted. PDF uploads skip the step. That work uses API time and memory, which is why it is a switch.

`infra/` blocks public access, forces bucket-owner object ownership, turns versioning on, and encrypts with SSE-S3 or an optional KMS key. The KMS path sets the key id and a bucket key; SSE-S3 does not. A bucket policy denies any request that is not using TLS. A lifecycle rule aborts unfinished multipart uploads and expires the `tmp` prefix. The IAM policy allows put, get, and delete only under the key prefix, and list only on the bucket ARN when the prefix condition matches. It does not grant `s3:*` on the account.

CORS on the bucket is for the page origin only, and it allows the form POST. The API still checks the type and the size. CORS is not an authorization control.

## Testing

Unit tests cover the config, the key builder, the upload rules, the HTTP API, and the image step. The S3 client test uses `aws-sdk-client-mock` for head and list, and signs a URL locally so it does not need a bucket. `test/minio.spec.ts` uploads through a presigned form when `docker info` succeeds, and skips that suite when Docker is down.

```bash
pnpm test
terraform -chdir=infra fmt -check -recursive
terraform -chdir=infra init -backend=false
terraform -chdir=infra validate
```

## Credit / attribution

This module is authored by Krishna Das ([github.com/kr1shnadas](https://github.com/kr1shnadas)).

Anyone who uses it must give credit to Krishna Das. That covers calling it from your own service and shipping a copy or a derivative. Keep the Apache-2.0 license header on the source files (`SPDX-License-Identifier: Apache-2.0` and `Copyright 2026 Krishna Das`). Keep the repository [LICENSE](../../LICENSE) and [NOTICE](../../NOTICE) intact. Section 4(d) of the Apache License 2.0 is why the NOTICE stays: a redistribution or a derivative work has to retain that file and give visible credit to Krishna Das, in the source, in the documentation that goes with it, or on a display the work normally shows.

The license remains Apache-2.0. This section does not change it.
