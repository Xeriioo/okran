---
title: Common calls
description: Upload, list, fetch and delete shares over HTTP with an API token or plain curl.
---

These are the calls most scripts need. Every other one has its own page, with its parameters, its answers and examples, starting with [shares](/docs/api/shares). For a first try without an account, see [your first call](/docs/first-call).

## Authentication

Create a key on your account page under API keys and send it as a bearer token:

```sh
export OKRAN_TOKEN=tsk_...
curl -H "Authorization: Bearer $OKRAN_TOKEN" https://share.example.com/api/v1/shares
```

A key has only the permissions you give it. A new one may only upload (`shares:create`). Listing needs `shares:read`, deleting `shares:delete`. Keys can expire, after 3650 days at most.

Where the instance allows anonymous uploads, creating a share needs no key.

## Create a share

The request body is the content, and everything else goes in the query string. Multipart forms are not accepted.

A file, gone after 24 hours:

```sh
curl -H "Authorization: Bearer $OKRAN_TOKEN" \
  --data-binary @report.pdf \
  "https://share.example.com/api/v1/shares?filename=report.pdf&expires_in_hours=24"
```

A note, which is what you get without `filename`:

```sh
curl -H "Authorization: Bearer $OKRAN_TOKEN" \
  --data-binary "hello" \
  "https://share.example.com/api/v1/shares?max_uses=1"
```

A short link:

```sh
curl -H "Authorization: Bearer $OKRAN_TOKEN" \
  --data-binary "https://example.com/a/long/address" \
  "https://share.example.com/api/v1/shares?kind=link"
```

The answer is JSON. `code` identifies the share and `path` is its address, such as `/s/CODE`. Without an account it also holds a `management_token`, the only way to change or delete that share later.

Other parameters: `title`, `expires_in_minutes`. Send a password in the `X-Share-Password` header.

To add a file to a share:

```sh
curl -H "Authorization: Bearer $OKRAN_TOKEN" \
  --data-binary @notes.txt \
  "https://share.example.com/api/v1/shares/CODE/files?filename=notes.txt"
```

## List and delete

```sh
curl -H "Authorization: Bearer $OKRAN_TOKEN" \
  "https://share.example.com/api/v1/shares?limit=20&offset=0"
```

The list is returned as `data` and `meta`.

```sh
curl -X DELETE -H "Authorization: Bearer $OKRAN_TOKEN" \
  https://share.example.com/api/v1/shares/CODE
```

For an anonymous share, send `X-Share-Management-Token` instead.

## Download

```sh
curl -OJ https://share.example.com/s/CODE/download
```

`-OJ` saves the file under its own name. For several files you get a ZIP; `?format=tar` or `?format=7z` change that, and `?file=0` takes the first file alone. A note is also readable as text at `/s/CODE/raw`. A protected share needs `-H "X-Share-Password: ..."`. Each download counts against a use limit.

## Upload with curl

Sending to the root of the instance answers with the link and nothing else:

```sh
curl -T report.pdf https://share.example.com/
```

```sh
echo "hello" | curl -T - https://share.example.com/
```

| Header | Meaning |
| --- | --- |
| `X-Share-Expires` | `30m`, `12h`, `1d` or `2w`; the unit is required |
| `X-Share-Max-Downloads` | use limit |
| `X-Share-Password` | password |
| `Accept: application/json` | answer in JSON |
| `Authorization: Bearer ...` | upload as your account |

The code and the management token come back in the `X-Share-Code` and `X-Share-Management-Token` response headers (`curl -D -` shows them). Errors are one line starting with `error:`.

## Large files

`/api/v1/uploads` takes a file in pieces and resumes after a broken connection, following the [tus](https://tus.io) protocol: `POST` with `Upload-Length`, then `PATCH` with `Upload-Offset`, and `HEAD` to ask how far it got. `okran` uses it. See [the resumable upload notes](/docs/internals/resumable).

## Errors

Every error of the API has the same body:

```json
{
  "code": "value_out_of_range",
  "message": "a number is outside the range this accepts",
  "details": { "field": "max_uses", "min": 1 }
}
```

Branch on `code`, which does not change. `message` is English for your logs and may be reworded. `details` holds what the code refers to, such as the field, the limit or `retry_after_secs`, and is empty when there is nothing to add. An error of the server itself also has a `request_id`, which is in the server's log.

Too many attempts are refused with `429` for a while: see [rate limits](/docs/limits#rate-limits).
