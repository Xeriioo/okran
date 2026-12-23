---
title: Server commands
description: The okran-server subcommands for passwords, invites, settings, quotas and storage.
---

With no argument, `okran-server` runs the server. The subcommands work on the database directly, so they work while the server is stopped and need no network.

## Running a command

A command must see the same configuration as the server, and the server must have started at least once: subcommands do not create or update the database.

Docker and Compose:

```sh
docker exec okran okran-server settings list
docker compose exec okran okran-server settings list
```

Add `-it` to `docker exec` for commands that ask a question.

With the systemd unit, run as the service user, from its directory, with its environment file:

```sh
sudo sh -c '
  set -a
  [ -f /etc/okran/okran.env ] && . /etc/okran/okran.env
  cd /var/lib/okran && exec runuser -u okran -- okran-server settings list
'
```

## reset-password

```sh
okran-server reset-password --username admin
```

With no other option it asks for the password twice. Without a terminal it generates one and prints it.

| Option | Effect |
| --- | --- |
| `-u`, `--username <name>` | the account, required |
| `--password-stdin` | read the new password from standard input, for scripts |
| `--generate` | choose one, print it, ask for a change at next sign-in |
| `-p`, `--password <value>` | on the command line, visible in `ps` and shell history |

Only one of the three password options can be used.

## reset-mfa

```sh
okran-server reset-mfa --username ada
```

Turns off two-step verification. The account signs in with its password alone and its recovery codes stop working.

## invite

```sh
okran-server invite --uses 5 --expires-in-days 7 --note "book club"
```

Prints a code, once. `-n`, `--uses` defaults to 1. `-d`, `--expires-in-days` defaults to never. Codes are only checked when `auth.registration` is `invite`.

## settings

| Command | Effect |
| --- | --- |
| `settings list` | every setting, its value and where it comes from |
| `settings set <key> <value>` | save one; the value is read as JSON, else as text |
| `settings reset <key>` | forget a saved value |
| `settings reset-all` | forget all saved values |

Changes apply when the server next starts. `reset-all` is the way back from a panel configuration that locked you out. Credentials are not printed, and settings read at start cannot be saved. See [settings](/docs/settings).

## quota

| Command | Effect |
| --- | --- |
| `quota list` | every role, and accounts with their own figure |
| `quota set <role\|user> <name> <bytes\|0\|none>` | how much it may store |
| `quota set-file <role\|user> <name> <bytes\|0\|none>` | largest single file |

Applies from the next request. `0` is no limit, `none` falls back to the next level. See [quotas](/docs/users#quotas).

## backends

| Command | Effect |
| --- | --- |
| `backends list` | the backends, without credentials |
| `backends add <name> <url>` | add one, or replace one of the same name |
| `backends default <name>` | send new uploads there |
| `backends capacity <name> <bytes>` | how much it may hold, `0` for no limit |
| `backends retire <name>` | stop sending new files there |
| `backends remove <name>` | remove one that holds nothing |

Changes apply when the server next starts. See [storage](/docs/storage).

## Health check and help

```sh
okran-server --health-check
okran-server help
```

`--health-check` asks the configured listener whether it is healthy and exits 0 if so. The container image uses it. The same answer is served at `GET /health`.
