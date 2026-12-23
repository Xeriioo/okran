---
title: Webhooks
description: Have Okran call a URL when a share is created, downloaded, expires or gets a comment.
---

There are two kinds of webhook. Each account can add up to ten that hear about its own shares. The instance can have up to ten that hear about every share, anonymous ones included; adding those takes permission to change settings.

Add your own on your account page under Webhooks, and the instance's under Webhooks in the admin panel. The signing secret is shown once.

## Events

| Event | When |
| --- | --- |
| `share.created` | a share is stored |
| `share.downloaded` | a retrieval is counted; a resumed download is not counted again |
| `share.expired` | it expired or used up its retrievals |
| `share.commented` | somebody comments or answers |
| `share.reviewed` | somebody approves or asks for a change |

A share that is deleted or disabled sends nothing.

## Body

```json
{
  "type": "share.downloaded",
  "timestamp": "2026-10-23T09:12:44Z",
  "data": {
    "id": "01K8...",
    "code": "0ZPQ4M7K",
    "url": "https://share.example.com/s/0ZPQ4M7K",
    "kind": "file",
    "title": null,
    "encrypted": false,
    "size_bytes": 5,
    "files": [{ "name": "notes.txt", "size_bytes": 5 }],
    "use_count": 1,
    "use_limit": 3,
    "expires_at": "2026-10-30T09:10:02Z",
    "owner_id": null
  }
}
```

- `url` is `null` unless `server.public_url` is set.
- File names and titles of encrypted shares are `null`.
- `download`, with the address and user agent, is added to instance webhooks only, while `share.access_log.enabled` is on.
- `review` is added to the two comment events.

For Discord, choose the Discord format and give a Discord webhook URL. It receives a readable message.

## Verify the signature

Requests follow [Standard Webhooks](https://www.standardwebhooks.com), so any of its libraries can check them:

- `webhook-id`: the event, identical on every retry
- `webhook-timestamp`: Unix seconds
- `webhook-signature`: `v1,` followed by the base64 HMAC-SHA256 of `id.timestamp.body`, keyed with the base64-decoded part of the secret after `whsec_`

## Delivery

Answer with a `2xx` within 10 seconds. Otherwise Okran retries after 30 seconds, 2 minutes, 10 minutes, 1 hour, 6 hours and 1 day, then gives up. Redirects are not followed.

An account's webhooks can only reach public addresses. The instance's webhooks can also reach your own network.

More in [the webhook notes](/docs/internals/webhooks).
