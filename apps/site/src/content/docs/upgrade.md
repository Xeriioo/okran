---
title: Upgrade
description: Move to a new release of Okran.
---

## Before you upgrade

[Back up](/docs/backup) the database and the data directory, and read the [release notes](https://github.com/Xeriioo/okran/releases).

> **Warning.** Downgrades are not supported. The server updates the database when it starts, and an older version cannot be expected to run on it. To go back, restore the backup made before the upgrade.

## Docker Compose

```sh
docker compose pull
docker compose up -d
```

If you pinned a release with `OKRAN_VERSION`, change it first.

## Docker

Remove the container and start it again from the new image with the same options. The volume keeps your data.

```sh
docker pull ghcr.io/xeriioo/okran:latest
docker stop okran
docker rm okran
docker run -d --name okran --restart unless-stopped \
  -p 12923:12923 -v okran-data:/data ghcr.io/xeriioo/okran:latest
```

## Binary with systemd

```sh
curl -fsSLO https://github.com/Xeriioo/okran/releases/latest/download/okran-server-linux-x86_64.tar.gz
curl -fsSLO https://github.com/Xeriioo/okran/releases/latest/download/SHA256SUMS
sha256sum -c --ignore-missing SHA256SUMS
tar -xzf okran-server-linux-x86_64.tar.gz
sudo install -m 0755 okran-server /usr/local/bin/
sudo systemctl restart okran
```
