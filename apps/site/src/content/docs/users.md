---
title: Users and roles
description: Decide who can upload and sign up, what each role may do and how much it may store.
---

Accounts, roles and invite codes are managed in the admin panel under `/admin`.

![The admin panel, open on its dashboard](../../assets/admin.png)

## Who can upload and sign up

| Setting | Default | Meaning |
| --- | --- | --- |
| `features.anonymous_upload` | `true` | visitors can upload without an account |
| `auth.registration` | `open` | `open`: anyone can sign up. `invite`: a code is needed. `closed`: no sign-up |
| `features.accounts` | `true` | with `false` there are no accounts at all, and anonymous upload must stay on |
| `auth.default_role` | `member` | the role new accounts get |

When the instance can send [mail](/docs/email), a sign-up is completed from a confirmation link sent to the address.

## Invite codes

With `auth.registration` set to `invite`, create codes under Invite codes, or:

```sh
okran-server invite --uses 5 --expires-in-days 7 --note "book club"
```

A code allows one sign-up and never expires unless you say otherwise. It is shown once. The panel also gives a sign-up link with the code filled in. Revoking a code does not affect the accounts made with it.

## Roles

An account has one role. Four are built in:

| Role | Can |
| --- | --- |
| `owner` | everything, including changing settings, deleting accounts and other people's shares, and granting permissions |
| `admin` | manage accounts and invite codes, see all shares, logs, statistics and settings; no changing settings, deleting accounts or others' shares, or granting permissions |
| `member` | upload, manage their own shares, create API keys |
| `guest` | what visitors without an account may do |

The first account is an `owner`. The permissions of built-in roles are fixed, but their limits can be changed. For anything else, add a role under Roles & permissions, and set `auth.default_role` to it if new accounts should get it.

## Managing accounts

Under Users you can:

- set an account's role
- set its storage quota and largest file
- disable it: it is signed out at once and its API keys stop working, while its shares stay up
- end all its shares
- delete it: the account is scrubbed, and its shares stay up as anonymous ones
- reset its two-step verification

There is no password field for other people's accounts. With mail set up, they use "Forgot your password?". Otherwise:

```sh
okran-server reset-password --username ada
```

## Quotas

A quota is the total an account may store. There is also a largest single file. Both can be set on a role or on one account, and the account's setting wins. The instance-wide `storage.max_total_bytes` and `server.max_body_bytes` still apply on top.

New instances have no quotas. The quota of `guest` is shared by all anonymous uploads together.

Set them in the panel or from the command line, in bytes:

```sh
okran-server quota list
okran-server quota set role member 10737418240        # 10 GiB each
okran-server quota set role guest 21474836480         # 20 GiB for all guests together
okran-server quota set-file role guest 26214400       # 25 MiB per file
okran-server quota set user ada 0                     # no limit for this account
okran-server quota set user ada none                  # back to the role's setting
```

`0` means no limit at that level. `none` removes the value so the next level applies. Changes apply from the next request.

Request links and albums count against the person who owns them.

Running these in Docker or systemd is covered in [server commands](/docs/server-cli#running-a-command).
