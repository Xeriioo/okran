---
title: Backup and restore
description: What to copy from an Okran instance and how to put it back.
---

## What to copy

| What | Where it is | Notes |
| --- | --- | --- |
| Database | `tessera.db` in the data directory, or your PostgreSQL or MySQL server | accounts, shares, settings and notes |
| Files | `blobs` in the data directory, or your [storage backends](/docs/storage) | every uploaded file |
| Secret key | `secret.key` in the data directory, or `security.secret_key` | opens the stored credentials |
| Your configuration | `docker-compose.yml`, `.env`, `okran.env`, proxy config |  |

The data directory is `/data` in the container and `/var/lib/okran/data` with the systemd unit. The database file is still called `tessera.db`, the project's former name.

> **Warning.** Keep `secret.key` with the database. It encrypts storage credentials, webhook addresses, two-factor secrets and the mail, sign-in and scanner passwords held in the database. Without it they cannot be read, and the server does not start if it cannot open its storage backends.

A backup of the whole data directory contains both the database and the key. To keep them apart, set `OKRAN_SECURITY__SECRET_KEY` (64 hexadecimal characters, for example from `openssl rand -hex 32`) before the first start and store it elsewhere.

## SQLite

The simplest consistent backup is a copy of the whole data directory while the server is stopped.

```sh
docker stop okran
docker run --rm -v okran-data:/data:ro -v "$PWD":/backup alpine \
  tar -czf /backup/okran-data.tar.gz -C /data .
docker start okran
```

With Docker Compose the volume is named `okran_okran-data`. `docker volume ls` shows what yours is called.

With systemd:

```sh
sudo systemctl stop okran
sudo tar -czf okran-data.tar.gz -C /var/lib/okran/data .
sudo systemctl start okran
```

To copy the database while the server runs, use SQLite's backup command. A plain `cp` of a database in use can miss what is still in its `-wal` file.

```sh
sqlite3 /var/lib/okran/data/tessera.db ".backup '/backups/tessera.db'"
```

The container image has no `sqlite3`. Run it on the host against the volume's directory, which `docker volume inspect` prints.

When copying while the server runs, copy the database first and the files after it, and copy `secret.key` too.

## PostgreSQL and MySQL

Use the database's own tools, then copy the data directory (for `secret.key` and `blobs`) and any external storage.

```sh
pg_dump -Fc "postgres://okran:password@localhost/okran" -f okran.dump
```

```sh
mysqldump --single-transaction -u okran -p okran > okran.sql
```

## External storage

Objects in S3, Azure, GCS or WebDAV are not part of the data directory. Protect them with the provider's versioning or replication, or copy them with a tool such as rclone.

## Restoring

1. Stop the server.
2. Put back the data directory, or restore the database and then the files.
3. For SQLite, when you restore a single database file, delete any `tessera.db-wal` and `tessera.db-shm` left next to it.
4. In a container, the files must be owned by user 65532.
5. Start the same version that made the backup, or a newer one.

Restoring a Docker volume:

```sh
docker stop okran
docker run --rm -v okran-data:/data -v "$PWD":/backup alpine \
  sh -c 'tar -tzf /backup/okran-data.tar.gz >/dev/null && rm -rf /data/* &&
         tar -xzf /backup/okran-data.tar.gz -C /data && chown -R 65532:65532 /data'
docker start okran
```

With PostgreSQL:

```sh
pg_restore --clean --if-exists -d "postgres://okran:password@localhost/okran" okran.dump
```

With MySQL:

```sh
mysql -u okran -p okran < okran.sql
```

> **Warning.** Restore the database and the files from the same moment. Okran regularly compares the two and deletes stored files that the database does not know about, once they are older than `storage.reconcile_grace_hours` (24 by default). If you restore an older database next to newer files and want to keep them, turn this off before starting the server.

```sh
docker run --rm -v okran-data:/data ghcr.io/xeriioo/okran:latest \
  settings set storage.reconcile_interval_hours 0
```
