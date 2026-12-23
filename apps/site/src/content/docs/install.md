---
title: Install
description: Run Okran with Docker, Docker Compose or a systemd service, then sign in and lock it down.
---

Okran is one server process with the web app built into it. By default it needs nothing else: the database is SQLite and files go to a local directory. It listens on port 12923.

## Docker

```sh
docker run -d --name okran --restart unless-stopped \
  -p 12923:12923 -v okran-data:/data ghcr.io/xeriioo/okran:latest
```

Open `http://localhost:12923`. Everything Okran keeps is in the `okran-data` volume.

Images are built for `linux/amd64` and `linux/arm64`. Tags are `latest`, a major version (`1`), a minor version (`1.1`) and an exact release (`1.1.0`).

> **Note.** The container runs as user 65532. A named volume works as is. If you mount a host directory instead, that user must be able to write to it.

## Docker Compose

```sh
curl -fsSLO https://raw.githubusercontent.com/Xeriioo/okran/main/docker-compose.yml
docker compose up -d
```

The file uses the `latest` image. Set `OKRAN_VERSION` in the shell or in a `.env` file next to it to pin a release.

To change a setting from the environment, add it under `environment`:

```yaml title="docker-compose.yml"
services:
  okran:
    environment:
      OKRAN_SERVER__PUBLIC_URL: https://share.example.com
```

[Settings](/docs/settings) explains the spelling and which other places a setting can come from.

## Binary with systemd

The server is a single static binary for Linux, x86_64 and aarch64. On Windows, run the Docker image; there is no Windows or macOS build of the server.

```sh
curl -fsSLO https://github.com/Xeriioo/okran/releases/latest/download/okran-server-linux-x86_64.tar.gz
curl -fsSLO https://github.com/Xeriioo/okran/releases/latest/download/SHA256SUMS
sha256sum -c --ignore-missing SHA256SUMS
tar -xzf okran-server-linux-x86_64.tar.gz

sudo useradd --system --home-dir /var/lib/okran --shell /usr/sbin/nologin okran
sudo install -m 0755 okran-server /usr/local/bin/
sudo install -d -o okran -g okran /var/lib/okran

curl -fsSLO https://raw.githubusercontent.com/Xeriioo/okran/main/packaging/okran.service
sudo install -m 0644 okran.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now okran
```

The service runs in `/var/lib/okran`, so the database and files are in `/var/lib/okran/data`. It listens on `127.0.0.1` only, ready for a reverse proxy on the same machine.

Environment variables are read from `/etc/okran/okran.env` if the file exists, one `NAME=value` per line:

```sh
sudo install -d /etc/okran
sudo install -m 0600 /dev/null /etc/okran/okran.env
```

```text title="/etc/okran/okran.env"
OKRAN_SERVER__HOST=0.0.0.0
```

Restart with `sudo systemctl restart okran` after editing it.

## First administrator

On first start Okran creates an account named `admin` with a random password and writes it once to the log.

```sh tab="Docker"
docker logs okran | grep password
```

```sh tab="Compose"
docker compose logs okran | grep password
```

```sh tab="Binary"
journalctl -u okran | grep password
```

Sign in as `admin`. You are asked to choose a new password straight away.

To choose the password yourself instead, set `OKRAN_AUTH__ADMIN_PASSWORD` before the first start (8 characters at least). `OKRAN_AUTH__ADMIN_USERNAME` and `OKRAN_AUTH__ADMIN_EMAIL` change the name and address. All three are only used while the instance has no account.

Lost the password later:

```sh
okran-server reset-password --username admin
```

With the binary, [server commands](/docs/server-cli#running-a-command) shows how to run it as the service user.

## Before going public

The defaults suit a private network. An instance on the internet needs the following first.

1. Put HTTPS in front of it and set `server.public_url` and `server.trusted_proxies`. See [reverse proxy](/docs/reverse-proxy).
2. Decide who can upload. `features.anonymous_upload` is on by default: anyone who reaches the page can upload.
3. Decide who can sign up. `auth.registration` is `open` by default. Set it to `invite` or `closed`.
4. Cap the storage. `storage.max_total_bytes` is unlimited by default, and so are [quotas](/docs/users#quotas).
5. Read [limits](/docs/limits) for file size and rate limits.

For example, to close uploads and sign-ups to strangers and cap storage at 50 GiB:

```sh
okran-server settings set features.anonymous_upload false
okran-server settings set auth.registration closed
okran-server settings set storage.max_total_bytes 53687091200
```

Restart Okran for these to apply.

The same options are in the admin panel at `/admin/settings`, where they apply without a restart. The repository has a [longer example for a public instance](https://github.com/Xeriioo/okran/blob/main/okran.public.env.example).

Then set up [backups](/docs/backup).
