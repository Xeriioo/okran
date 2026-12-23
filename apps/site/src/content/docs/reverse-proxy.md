---
title: Reverse proxy
description: Serve Okran over HTTPS behind Caddy, nginx or Traefik.
---

Okran speaks plain HTTP. Put a reverse proxy in front of it to serve HTTPS, then tell Okran its public address and which proxy to believe.

## Tell Okran about the proxy

Two settings:

- `server.public_url`: the address people use. Okran builds links in previews, notifications, sign-in callbacks and passkeys from it.
- `server.trusted_proxies`: the addresses your proxy connects from, as IP addresses or CIDR ranges. Okran reads the client address from `X-Forwarded-For` only for these.

In the environment:

```sh
OKRAN_SERVER__PUBLIC_URL=https://share.example.com
OKRAN_SERVER__TRUSTED_PROXIES=127.0.0.1,::1
```

Or in the admin panel under Settings, Network & proxy. Or from the command line, followed by a restart:

```sh
okran-server settings set server.public_url https://share.example.com
okran-server settings set server.trusted_proxies '["127.0.0.1","::1"]'
```

> **Warning.** Without `server.trusted_proxies`, every visitor has the proxy's address, so they all share the same rate limits: a few wrong passwords from one person lock out everyone. Never list an address that clients can reach Okran from, since whatever is listed can claim to be anyone.

Which address to list depends on where the proxy runs:

| Setup | Value |
| --- | --- |
| Proxy and Okran on the same machine, no containers | `127.0.0.1,::1` |
| Proxy and Okran containers on one Docker network | that network's subnet |
| Proxy on the host, Okran in a container with a published port | the gateway of the container's Docker network |

To find a Docker network's subnet and gateway:

```sh
docker network inspect <network> --format '{{json .IPAM.Config}}'
```

To check the result, sign in again and look at your sessions on your account page. They should show your own address. "Unknown" means the proxy is not in the list.

If Okran runs in Docker and only the host's proxy should reach it, publish the port on the loopback address:

```yaml
services:
  okran:
    ports:
      - "127.0.0.1:12923:12923"
```

## Body size

The web app sends each file in one request, so the proxy has to accept a body as large as `server.max_body_bytes` (100 MiB by default). If you raise that setting, raise the proxy's limit too. See [limits](/docs/limits#file-size).

## Caddy

```caddyfile
share.example.com {
	reverse_proxy 127.0.0.1:12923
}
```

Caddy obtains the certificate, passes the `Host` header through, sets `X-Forwarded-For` and `X-Forwarded-Proto`, and has no body size limit unless you add one.

## nginx

nginx limits request bodies to 1 MiB unless told otherwise, and sends none of the forwarding headers on its own.

```nginx
server {
    listen 443 ssl;
    server_name share.example.com;

    ssl_certificate     /etc/letsencrypt/live/share.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/share.example.com/privkey.pem;

    # At least server.max_body_bytes.
    client_max_body_size 100m;

    location / {
        proxy_pass http://127.0.0.1:12923;
        proxy_http_version 1.1;
        # Stream uploads through instead of writing them to disk first.
        proxy_request_buffering off;

        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## Traefik

Traefik has no body size limit, but by default it gives a whole request, body included, 60 seconds to arrive. That cuts off large uploads on slow lines. Raise it on the entry point, in Traefik's static configuration:

```yaml
entryPoints:
  websecure:
    address: ":443"
    transport:
      respondingTimeouts:
        # 0 removes the limit. Okran drops stalled uploads itself.
        readTimeout: 0
```

Then label the container:

```yaml
services:
  okran:
    image: ghcr.io/xeriioo/okran:latest
    volumes:
      - okran-data:/data
    labels:
      - traefik.enable=true
      - traefik.http.routers.okran.rule=Host(`share.example.com`)
      - traefik.http.routers.okran.entrypoints=websecure
      - traefik.http.routers.okran.tls.certresolver=letsencrypt
      - traefik.http.services.okran.loadbalancer.server.port=12923

volumes:
  okran-data:
```

This assumes a `websecure` entry point and a certificate resolver named `letsencrypt`, and that Traefik and Okran share a network.

## HTTPS

Use HTTPS for anything but a test on your own machine. Browsers only allow end-to-end encryption and passkeys on HTTPS pages (or `localhost`).

The session cookie is marked `Secure` when a trusted proxy sends `X-Forwarded-Proto: https`. To force it either way, set `auth.cookie_secure` to `always` or `never`.
