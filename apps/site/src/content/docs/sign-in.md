---
title: Sign-in
description: Passwords, passkeys, two-step verification, and sign-in through GitHub, Discord or an OpenID Connect provider.
---

Password sign-in is always there. Everything on this page adds to it.

## Passkeys and two-step verification

Each person sets these up on their account page.

- A passkey signs in on its own, in place of the password and the second step. Browsers only allow passkeys over HTTPS or on `localhost`, and each one is tied to the host name. Set `server.public_url` before people register them, and expect them to stop working if the host name changes.
- Two-step verification asks for a code from an authenticator app after the password. Recovery codes are given when it is set up. It is not asked after a passkey or after sign-in through a provider.

For someone who lost both the app and the codes, reset it under Users in the panel, or:

```sh
okran-server reset-mfa --username ada
```

## Third-party providers

Set up under Settings, Third-party sign-in. `server.public_url` must be set first: the callback address is built from it. Register these with the provider:

| Provider       | Callback URL                                             |
| -------------- | -------------------------------------------------------- |
| OpenID Connect | `https://share.example.com/api/v1/auth/oidc/callback`    |
| GitHub         | `https://share.example.com/api/v1/auth/github/callback`  |
| Discord        | `https://share.example.com/api/v1/auth/discord/callback` |

A provider is offered on the sign-in page once its client ID and secret are set (and, for OpenID Connect, its issuer). A provider must give an email address, or the sign-in is refused.

### GitHub

Create an OAuth app in GitHub's developer settings with the callback URL above, then:

```sh
okran-server settings set auth.github.client_id CLIENT_ID
okran-server settings set auth.github.client_secret CLIENT_SECRET
```

`auth.github.base_url` points at a GitHub Enterprise server. The `user:email` scope is required.

### Discord

Create an application in Discord's developer portal, add the callback URL under OAuth2, and set `auth.discord.client_id` and `auth.discord.client_secret`. The `email` scope is required.

### OpenID Connect with Pocket ID

The same settings work with Authentik, Authelia, Keycloak and other providers.

In Pocket ID:

1. Open Administration, Clients and add a client. Keep the type "Confidential".
2. Set the callback URL to `https://share.example.com/api/v1/auth/oidc/callback`.
3. Copy the client secret (shown once) and the client ID.
4. On the client's Access tab, choose who may sign in. A new client lets nobody in.

In Okran, enter the same values in the panel, or:

```sh
okran-server settings set auth.oidc.issuer https://id.example.com
okran-server settings set auth.oidc.client_id CLIENT_ID
okran-server settings set auth.oidc.client_secret CLIENT_SECRET
okran-server settings set auth.oidc.display_name "Pocket ID"
```

The issuer is the address of the provider, without `/.well-known/openid-configuration`. It must use HTTPS. Restart the server after using the command line.

To let in only the members of one group, request the `groups` scope and name the group:

```sh
okran-server settings set auth.oidc.scopes '["openid","email","profile","groups"]'
okran-server settings set auth.oidc.required_group okran
```

The group is read from the `groups` claim. Providers that put it elsewhere need `auth.oidc.group_claim`; dots reach into nested claims, as in Keycloak's `realm_access.roles`. A missing claim refuses everyone.

## Who gets an account

By default a first sign-in through a provider follows `auth.registration`, invite code included. Each provider can override that with its `allow_registration` setting, such as `auth.oidc.allow_registration`:

- `inherit`: as `auth.registration` says (default)
- `always`: create the account whatever it says
- `never`: only existing accounts

For accounts that live in your identity provider and nowhere else, set `auth.registration` to `closed` and `auth.oidc.allow_registration` to `always`. Do not set `always` for GitHub or Discord unless you mean to let in anyone who has an account there.

New accounts get `auth.default_role`. Nothing a provider says grants a role.

## Existing accounts

If someone with a password account signs in through a provider that reports the same address, the sign-in is refused unless you allow linking:

- OpenID Connect: `auth.oidc.link_by_email` is `never` (default), `when_verified` or `always`.
- GitHub and Discord: `auth.github.link_by_verified_email` and `auth.discord.link_by_verified_email`, off by default.

> **Warning.** `always` trusts every address the provider sends. Use it only for a provider you run and create the accounts on yourself.

People can also link a provider themselves on their account page.

## Signing out

Okran accepts OpenID Connect back-channel logout at `https://share.example.com/api/v1/auth/oidc/backchannel-logout`. Register it if your provider supports it, so that disabling someone there also ends the sessions they opened through it.

Details are in [the OpenID Connect notes](/docs/internals/oidc).
