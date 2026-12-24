---
title: Settings
description: Where settings come from, how to set them, and every setting with its default.
---

## Where a setting comes from

Three layers, each overriding the one before:

1. the built-in default
2. the environment
3. a value saved from the admin panel or with `okran-server settings set`

There is no configuration file.

So a variable you set has no effect on a setting that was saved earlier. `okran-server settings list` shows where each value comes from, and `settings reset` removes a saved one.

## In the environment

Prefix `OKRAN_`, then the setting's name in capitals, with `__` in place of each dot.

| Setting               | Variable                      |
| --------------------- | ----------------------------- |
| `server.port`         | `OKRAN_SERVER__PORT`          |
| `auth.oidc.client_id` | `OKRAN_AUTH__OIDC__CLIENT_ID` |

Lists are written `["a","b"]`. `server.trusted_proxies`, `server.locked_settings` and `share.blocked_extensions` also accept `a,b`.

A misspelled `OKRAN_` variable stops the server at start.

## In the panel

`/admin/settings`, for accounts allowed to change settings (the `owner` role). Changes apply at once. The panel needs `features.admin`.

## From the command line

```sh
okran-server settings list
okran-server settings set share.default_expiry_hours 72
okran-server settings reset share.default_expiry_hours
okran-server settings reset-all
```

A value is read as JSON if it parses, and as text otherwise. Changes apply the next time the server starts. See [running a command](/docs/server-cli#running-a-command).

## Settings that only the environment can change

Those marked "Start" below are read once, when the server starts. Neither the panel nor `settings set` accepts them: set the variable and restart. The same goes for `database.url`, `security.secret_key` and `auth.admin_password`, which hold credentials.

Passwords and client secrets can be saved from the panel but are never shown again. They are stored encrypted with `security.secret_key`.

## Locking settings

An administrator can normally override what the environment says. If you give that role to people you do not fully trust, name what they must not change:

```sh
OKRAN_SERVER__LOCKED_SETTINGS='["mail","scan","auth.oidc","share.blocked_extensions","storage"]'
```

An entry is a key or a section. `mail` covers `mail.host` and every other `mail.` key. An entry that names nothing stops the server at start.

A locked setting is read-only in the panel and `settings set` refuses it. A value saved earlier is ignored while the lock is there.

Locking a password or secret also locks the address it is sent to. `server.trusted_proxies` and `server.trusted_proxy` lock together.

`storage` or `storage.backends` stops the panel from adding, changing or removing storage backends. `okran-server backends` still works on the server itself.

Webhooks added by an administrator are not settings. The lock does not limit where they point.

## server

| Name | Default | Meaning |
| --- | --- | --- |
| `server.host` | `127.0.0.1` | address to listen on; `0.0.0.0` in the image. Start |
| `server.port` | `12923` | port. Start |
| `server.public_url` | empty | the address people use |
| `server.locked_settings` | `[]` | settings the panel cannot change. Start |
| `server.trusted_proxies` | `[]` | proxies allowed to state the client's address |
| `server.trusted_proxy` | `false` | deprecated, use `trusted_proxies` |
| `server.data_dir` | `data` | secret key, logs, default storage; `/data` in the image. Start |
| `server.max_body_bytes` | `104857600` | largest file, 100 MiB. Start |
| `server.part_size_bytes` | `8388608` | size of a part sent to storage, at least 5 MiB |
| `server.request_timeout_secs` | `30` | time limit for requests other than uploads |
| `server.upload_stall_secs` | `30` | an upload sending nothing for this long is dropped |
| `server.cors_allowed_origins` | `[]` | other origins allowed to call the API. Start |
| `server.assets_dir` | empty | serve the web app from a directory. Start |

## database

| Name | Default | Meaning |
| --- | --- | --- |
| `database.url` | `sqlite://data/okran.db` | `sqlite:`, `postgres:` or `mysql:` (also `mariadb:`). Start |
| `database.max_connections` | `8` | connection pool size. Start |
| `database.acquire_timeout_secs` | `10` | wait for a connection. Start |
| `database.run_migrations` | `true` | update the schema at start. Start |

## features

| Name | Default | Meaning |
| --- | --- | --- |
| `features.accounts` | `true` | sign-up, sign-in and sessions |
| `features.admin` | `true` | the admin panel |
| `features.anonymous_upload` | `true` | upload without an account |
| `features.encryption` | `false` | allow [end-to-end encrypted](/docs/encryption) shares |
| `features.docs` | `false` | an API browser at `/docs` on your instance. Start |

## auth

See [users](/docs/users) and [sign-in](/docs/sign-in).

| Name | Default | Meaning |
| --- | --- | --- |
| `auth.registration` | `open` | `open`, `invite` or `closed` |
| `auth.default_role` | `member` | role of new accounts, by name |
| `auth.session_ttl_hours` | `720` | how long a sign-in lasts |
| `auth.login_history_days` | `90` | how long ended sessions are listed (1 to 730) |
| `auth.cookie_secure` | `auto` | `auto`, `always` or `never` |
| `auth.admin_username` | `admin` | first administrator, on first start |
| `auth.admin_email` | `admin@localhost.invalid` | its address |
| `auth.admin_password` | empty | its password; empty generates one |

### Passwords

| Name | Default | Meaning |
| --- | --- | --- |
| `auth.password.min_length` | `8` | shortest password, 8 at least |
| `auth.password.max_length` | `256` | longest, up to 1024 |
| `auth.password.require_mixed_case` | `false` | upper and lower case |
| `auth.password.require_digit` | `false` | a digit |
| `auth.password.require_symbol` | `false` | a symbol; a space does not count |
| `auth.pwned.enabled` | `false` | refuse passwords found in breaches (Have I Been Pwned) |
| `auth.pwned.url` | `https://api.pwnedpasswords.com` | the range API |
| `auth.hashing.memory_kib` | `19456` | Argon2id memory, 7168 at least |
| `auth.hashing.iterations` | `2` | Argon2id passes |
| `auth.hashing.lanes` | `1` | Argon2id lanes |

### Rate limits

See [limits](/docs/limits#rate-limits).

| Name                                                      | Default     |
| --------------------------------------------------------- | ----------- |
| `auth.throttle.login.max_attempts`, `.window_secs`        | `10`, `900` |
| `auth.throttle.source.max_attempts`, `.window_secs`       | `120`, `60` |
| `auth.throttle.lookup.max_attempts`, `.window_secs`       | `60`, `60`  |
| `auth.throttle.share.max_attempts`, `.window_secs`        | `10`, `900` |
| `auth.throttle.reset.max_attempts`, `.window_secs`        | `3`, `3600` |
| `auth.throttle.registration.max_attempts`, `.window_secs` | `3`, `3600` |
| `auth.throttle.verification.max_attempts`, `.window_secs` | `3`, `3600` |
| `auth.throttle.speed.max_attempts`, `.window_secs`        | `5`, `3600` |
| `auth.throttle.pwned.max_attempts`, `.window_secs`        | `30`, `60`  |
| `auth.throttle.max_tracked_keys`                          | `10000`     |

`max_tracked_keys` bounds the memory the counters use (up to 100000).

### OpenID Connect

| Name | Default | Meaning |
| --- | --- | --- |
| `auth.oidc.issuer` | empty | provider's address; empty turns it off |
| `auth.oidc.client_id` | empty | client ID |
| `auth.oidc.client_secret` | empty | client secret |
| `auth.oidc.scopes` | `["openid","email","profile"]` | `email` is required |
| `auth.oidc.required_group` | empty | only this group may sign in |
| `auth.oidc.group_claim` | `groups` | claim listing groups |
| `auth.oidc.display_name` | empty | button label; empty uses the issuer's host |
| `auth.oidc.link_by_email` | `never` | `never`, `when_verified` or `always` |
| `auth.oidc.allow_registration` | `inherit` | `inherit`, `always` or `never` |

### GitHub and Discord

| Name | Default | Meaning |
| --- | --- | --- |
| `auth.github.client_id` | empty | client ID |
| `auth.github.client_secret` | empty | client secret |
| `auth.github.scopes` | `["read:user","user:email"]` | `user:email` is required |
| `auth.github.base_url` | empty | GitHub Enterprise address |
| `auth.github.display_name` | `GitHub` | button label |
| `auth.github.link_by_verified_email` | `false` | attach to an account with the same address |
| `auth.github.allow_registration` | `inherit` | `inherit`, `always` or `never` |
| `auth.discord.client_id` | empty | client ID |
| `auth.discord.client_secret` | empty | client secret |
| `auth.discord.scopes` | `["identify","email"]` | `email` is required |
| `auth.discord.base_url` | empty | ignored |
| `auth.discord.display_name` | `Discord` | button label |
| `auth.discord.link_by_verified_email` | `false` | attach to an account with the same address |
| `auth.discord.allow_registration` | `inherit` | `inherit`, `always` or `never` |

## share

| Name | Default | Meaning |
| --- | --- | --- |
| `share.code_length` | `8` | characters in a code (4 to 32) |
| `share.default_expiry_hours` | `168` | lifetime when none is chosen; `0` uses the maximum |
| `share.max_expiry_hours` | `720` | longest lifetime; `0` for none |
| `share.spaces` | `true` | allow [permanent spaces](/docs/collaborate#spaces) |
| `share.strip_metadata` | `true` | remove photo location and camera details by default |
| `share.blocked_extensions` | `[]` | refused [file types](/docs/limits#blocked-file-types) |
| `share.max_text_bytes` | `1048576` | largest note (up to 16 MiB) |
| `share.inline_threshold_bytes` | `65536` | upload held in memory before streaming to storage (up to 1 MiB) |
| `share.ticket_ttl_hours` | `24` | longest a started download can be resumed |
| `share.ticket_idle_hours` | `1` | and how long it may sit idle |
| `share.retain_after_death_hours` | `168` | how long a finished share is remembered, so its link can say it is gone; its files go within the hour |
| `share.upload_session_ttl_hours` | `24` | unfinished uploads kept |
| `share.access_log.enabled` | `false` | record address and browser of every download |
| `share.access_log.retention_days` | `30` | how long to keep those records |

## storage

See [storage](/docs/storage).

| Name | Default | Meaning |
| --- | --- | --- |
| `storage.max_total_bytes` | `0` | most the instance stores; `0` unlimited |
| `storage.split_across_backends` | `false` | spread a large file over several backends |
| `storage.reconcile_interval_hours` | `24` | compare storage with the database; `0` off |
| `storage.reconcile_grace_hours` | `24` | age before an unknown object is deleted |

## mail

See [email](/docs/email). An empty `mail.host` turns mail off.

| Name | Default | Meaning |
| --- | --- | --- |
| `mail.host` | empty | SMTP relay |
| `mail.port` | `587` | port |
| `mail.tls` | `auto` | `auto`, `starttls`, `implicit` or `none` |
| `mail.username` | empty | relay user |
| `mail.password` | empty | relay password |
| `mail.from` | empty | sender address |
| `mail.public_url` | empty | start of links in mail |
| `mail.reset_ttl_minutes` | `30` | password reset link lifetime (1 to 1440) |
| `mail.registration_ttl_hours` | `24` | confirmation link lifetime (1 to 168) |
| `mail.deposit_notices` | `true` | tell owners when files arrive |
| `mail.review_notices` | `true` | tell owners about comments |
| `mail.invitations` | `true` | allow mailing links |

## scan

See [malware scanning](/docs/scanning).

| Name | Default | Meaning |
| --- | --- | --- |
| `scan.url` | empty | `clamd://host:port` or `http(s)://`; empty is off |
| `scan.authorization` | empty | `Authorization` header for an HTTP scanner |

## site, appearance and og

See [appearance](/docs/appearance).

| Name                | Default   | Meaning                     |
| ------------------- | --------- | --------------------------- |
| `site.title`        | `Okran`   | instance name               |
| `site.description`  | empty     | short description           |
| `site.language`     | `en`      | `en` or `fr`                |
| `appearance.mode`   | `system`  | `light`, `dark` or `system` |
| `appearance.theme`  | `default` | colour palette              |
| `appearance.accent` | `ink`     | accent colour               |
| `og.layout`         | empty     | your own link preview card  |

## speed and bandwidth

See [limits](/docs/limits).

| Name | Default | Meaning |
| --- | --- | --- |
| `speed.enabled` | `false` | speed test page |
| `speed.anonymous` | `false` | open to visitors |
| `speed.max_bytes` | `26214400` | most one test moves |
| `bandwidth.upload` | `0` | bytes per second, all uploads |
| `bandwidth.download` | `0` | bytes per second, all downloads |
| `bandwidth.upload_per_transfer` | `0` | bytes per second, each upload |
| `bandwidth.download_per_transfer` | `0` | bytes per second, each download |

## logs, audit and telemetry

| Name | Default | Meaning |
| --- | --- | --- |
| `logs.retention_days` | `3` | days of log files the panel can read (1 to 90) |
| `logs.min_level` | `trace` | least severe line written to them |
| `audit.retention_days` | `180` | days audit entries are kept (1 to 3650) |
| `audit.record_share_events` | `true` | record shares created, fetched and removed |
| `telemetry.format` | `pretty` | `pretty` or `json`; `json` in the image. Start |
| `telemetry.filter` | `info` | log level filter. Start |
| `telemetry.ansi` | `true` | coloured output; off in the image. Start |

## security

| Name | Default | Meaning |
| --- | --- | --- |
| `security.secret_key` | empty | 64 hex characters that encrypt stored credentials; empty uses `secret.key` in the data directory. Start |
