---
title: Limits
description: File size, storage totals, rate limits, bandwidth caps and blocked file types.
---

## File size

`server.max_body_bytes` is the largest file the instance takes. It defaults to 104857600 (100 MiB). It applies to each file, not to the share as a whole.

Change it in the environment and restart. The panel cannot change it.

```sh
OKRAN_SERVER__MAX_BODY_BYTES=2147483648
```

Your [reverse proxy](/docs/reverse-proxy#body-size) has to accept bodies at least that large.

A role or an account can have a lower limit, set with [quotas](/docs/users#quotas). It cannot raise the instance's.

Notes have their own limit, `share.max_text_bytes`: 1 MiB by default.

## Totals

| Limit | Default | Set with |
| --- | --- | --- |
| everything the instance stores | unlimited | `storage.max_total_bytes` |
| what one account or role stores | unlimited | [quotas](/docs/users#quotas) |
| what one backend holds | unlimited | [`backends capacity`](/docs/storage#several-backends) |

An upload that does not fit is refused. Unfinished uploads count while they wait to be resumed, for `share.upload_session_ttl_hours` (24).

## Lifetimes

`share.default_expiry_hours` (168) is used when the sender does not choose. `share.max_expiry_hours` (720) is the longest anyone can ask for; `0` removes the ceiling. Lifetimes decide how much disk you need more than any quota does.

## Rate limits

Each limit is a number of attempts per time window, set with `auth.throttle.NAME.max_attempts` and `auth.throttle.NAME.window_secs`.

| Name | Counts | Per | Default |
| --- | --- | --- | --- |
| `login` | failed sign-ins | account and address | 10 per 900 s |
| `source` | expensive requests | address | 120 per 60 s |
| `lookup` | codes that do not exist | address | 60 per 60 s |
| `share` | wrong share passwords | share and address | 10 per 900 s |
| `reset` | password reset mail | email address | 3 per 3600 s |
| `registration` | sign-up mail | email address | 3 per 3600 s |
| `verification` | verification mail | email address | 3 per 3600 s |
| `speed` | speed tests | address | 5 per 3600 s |
| `pwned` | breached password checks | address | 30 per 60 s |

Do not set either number to `0`. Addresses are only right behind a proxy once [`server.trusted_proxies`](/docs/reverse-proxy) is set.

`lookup` is what makes short codes safe: if you shorten `share.code_length` (8), keep it strict.

## Bandwidth

All in bytes per second, `0` for unlimited, at least 1024 otherwise. The panel takes Mbit/s.

| Setting                           | Caps                   |
| --------------------------------- | ---------------------- |
| `bandwidth.upload`                | all uploads together   |
| `bandwidth.download`              | all downloads together |
| `bandwidth.upload_per_transfer`   | each upload            |
| `bandwidth.download_per_transfer` | each download          |

A transfer is one connection, so a download manager opening several gets the per-transfer limit on each. Downloads sent [straight from a bucket](/docs/storage#downloading-straight-from-the-bucket) are not limited.

## Slow and stalled requests

An upload has no time limit, but is dropped when nothing arrives for `server.upload_stall_secs` (30). Other requests get `server.request_timeout_secs` (30).

## Blocked file types

```sh
okran-server settings set share.blocked_extensions '["exe","apk","scr"]'
```

Files are checked when uploaded and again when downloaded, so a new rule also covers older shares. With `exe`, `elf` or `macho` in the list, such programs are also recognised by their first bytes, whatever their name. [End-to-end encrypted](/docs/encryption) files cannot be checked.

## Speed test

`speed.enabled` adds a page at `/speed` that measures the line to your server. It is off by default; `speed.anonymous` opens it to visitors, and `speed.max_bytes` (25 MiB) caps what one test moves.
