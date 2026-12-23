---
title: Storage
description: Keep files on local disk, S3, Azure, Google Cloud Storage or WebDAV, or several of them at once.
---

A new instance stores files in `blobs` under its data directory and needs no setup. Notes are kept in the database; files of every size go to storage.

Each place files can go is a backend. Manage them in the admin panel under Settings, Storage, where changes take effect at once, or with `okran-server backends`, where they take effect the next time the server starts. Backends are not settings and have no environment variable.

## Local

In the panel, choose "Local directory" and give a path. In a container it has to be a mounted volume that user 65532 can write to.

```sh
okran-server backends add disk2 /mnt/disk2/okran
```

## S3-compatible

For Amazon S3, MinIO, Garage, RustFS, SeaweedFS and others. In the panel, enter the bucket, an optional prefix, the endpoint (leave it empty for Amazon), the region and the access key.

From the command line there is only a URL, and the rest comes from the environment of the server:

```sh
okran-server backends add s3 s3://my-bucket/okran
okran-server backends default s3
```

```sh
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_ENDPOINT=https://s3.example.com
AWS_REGION=eu-west-1
```

For an endpoint without HTTPS, also set `AWS_ALLOW_HTTP=true`. The credentials need to read, write, delete and list.

## Azure Blob Storage

In the panel, enter the container, the account name and the account key. From the command line:

```sh
okran-server backends add azure az://my-container/okran
```

with `AZURE_STORAGE_ACCOUNT_NAME` and `AZURE_STORAGE_ACCOUNT_KEY` in the server's environment.

## Google Cloud Storage

In the panel, enter the bucket and paste the service account's JSON key. From the command line:

```sh
okran-server backends add gcs gs://my-bucket/okran
```

with `GOOGLE_SERVICE_ACCOUNT` (path to the key file) or `GOOGLE_SERVICE_ACCOUNT_KEY` (its contents) in the server's environment. Google Cloud Storage is not covered by the project's tests.

## WebDAV

Give an `https://` address, with user name and password.

WebDAV cannot stream an upload, so it only takes files small enough to hold in memory, up to `share.inline_threshold_bytes` (64 KiB by default, 1 MiB at most). Larger files go to another backend, or are refused if there is none. It is rarely the right choice.

## Several backends

One backend is the default for new uploads. Give each one a capacity and Okran fills the fullest backend that still has room. Object stores do not report their size, so type it in; `0` means no limit.

```sh
okran-server backends list
okran-server backends capacity s3 10737418240
okran-server backends default s3
okran-server backends retire local
okran-server backends remove local
```

- `retire` stops new files going there; what it holds is still served.
- `remove` is refused while files are still stored there. Removing does not move content.

By default one file is never split, so a file must fit on a single backend. With `storage.split_across_backends` on, a larger file is spread over several. A split file cannot be downloaded straight from storage. Resumable uploads, `okran send` among them, do not split.

## Downloading straight from the bucket

For S3 and Google Cloud Storage, "Direct access" sends browsers to the bucket for downloads and upload parts, so the traffic does not cross your server. Turn it on only if your users can reach the bucket: a bucket on a private network will not work for them.

Direct downloads apply to shares with a single file, no password, no use limit and no splitting. Direct uploads and split files need this CORS rule on the bucket:

```json
[
  {
    "AllowedOrigins": ["https://share.example.com"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Downloads sent to the bucket are not subject to [bandwidth limits](/docs/limits#bandwidth).

## Credentials

Keys entered in the panel or in a URL are stored encrypted with `security.secret_key`. Keep that key with your [backups](/docs/backup).

More in [the storage notes](/docs/internals/storage) and [the splitting notes](/docs/internals/splitting).
