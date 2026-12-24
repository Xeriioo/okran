---
title: Your first call
description: Send a note, read it back and delete it, with nothing to install and no account.
---

The [demo](https://demo.okran.app) takes calls from anyone, so you can try the API before you have a server. What you send there is public and gone within the hour.

## Send a note

The body of the request is the content:

```sh tab="curl"
curl --data-binary "hello" \
  "https://demo.okran.app/api/v1/shares?title=My+first+call"
```

```js tab="JavaScript"
const response = await fetch(
  "https://demo.okran.app/api/v1/shares?title=My+first+call",
  { method: "POST", body: "hello" }
);
const share = await response.json();
```

```python tab="Python"
import requests

share = requests.post(
    "https://demo.okran.app/api/v1/shares",
    params={"title": "My first call"},
    data="hello",
).json()
```

The answer describes the share. Two of its fields matter here:

```json
{
  "code": "R9S7C76XEK",
  "path": "/s/R9S7C76XEK",
  "management_token": "cd0035b1..."
}
```

`path` is the page to give to someone. `management_token` is how you change or delete the share later, and it is shown this once.

## Read it back

Put your own code in place of `CODE`:

```sh
curl https://demo.okran.app/s/CODE/raw
```

## Delete it

```sh
curl -X DELETE \
  -H "X-Share-Management-Token: TOKEN" \
  https://demo.okran.app/api/v1/shares/CODE
```

A deleted share answers `404` from then on, like one that never was.

## Use your own server

1. Sign in, open your account page and create a key under API keys. Give it `shares:create` and `shares:read`.
2. Keep it in a variable:

   ```sh
   export OKRAN_TOKEN=tsk_...
   ```

3. List what your account has sent:

   ```sh
   curl -H "Authorization: Bearer $OKRAN_TOKEN" \
     https://share.example.com/api/v1/shares
   ```

Shares made with a key belong to its account, so they need no management token.

## Try a call from this site

Every call that a script can make has a "Try it" button on its page, starting with [Create share](/docs/api/shares/create-share). It uses the demo, or your own server once that server lets this site call it:

```sh
OKRAN_SERVER__CORS_ALLOWED_ORIGINS='["https://okran.app"]'
```

This needs Okran 1.2.0 or newer. Your key goes straight from your browser to your server, and is forgotten when you close the tab.

## Use another tool

[`openapi.json`](/openapi.json) describes the whole API. Postman, Insomnia and Bruno import it from its address, `https://okran.app/openapi.json`, and code generators read it too:

```sh
npx openapi-typescript https://okran.app/openapi.json -o okran.d.ts
```

Your server has its own copy at `/openapi.json`, for the version it runs.
