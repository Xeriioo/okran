---
title: Upgrade
description: Move to a new release of Okran, or come over from Tessera.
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

## Coming from Tessera

Okran was called Tessera up to Tessera 2.1.0. Its version numbers started again at 1.0.0, so 1.0.0 is newer than 2.1.0.

Your database, links, encrypted shares and sessions carry over as they are. What changes:

| Tessera                         | Okran                   |
| ------------------------------- | ----------------------- |
| image `ghcr.io/xeriioo/tessera` | `ghcr.io/xeriioo/okran` |
| binary `tessera-server`         | `okran-server`          |
| command `tess`                  | `okran`                 |
| variables `TESSERA_...`         | `OKRAN_...`             |

Variables starting with `TESSERA_` are still read. If both spellings of one are set, `OKRAN_` wins.

With Docker, change the image and keep your volume and your settings.

> **Warning.** Keep your existing Compose file and only change the image in it. The file Okran ships uses a different project and volume name, so starting it in place of yours gives you an empty instance. Your data is still in the old volume.

If you do switch to the new file, point it at the old volume. `docker volume ls` shows its name, which is usually `tessera_tessera-data`:

```yaml
volumes:
  okran-data:
    external: true
    name: tessera_tessera-data
```

With systemd, install `okran-server` and change `ExecStart` in your existing unit to `/usr/local/bin/okran-server`. Keep its user, directory and environment file, then run `sudo systemctl daemon-reload` and restart it.

On your computers, install [`okran`](/docs/terminal). It finds the sign-in that `tess` saved.
