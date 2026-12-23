---
title: Work together
description: Keep a share alive as a space, let others add to an album, and collect comments and approval.
---

These options turn a file share into something people come back to. All three need an account, and the share must be a file share you own. Turn them on from the share's settings, on the share page or under My shares.

## Spaces

A space is a share with no end date. The link never expires, and you add, replace or remove files whenever you like. It cannot also have a use limit.

```sh
okran send --space handbook.pdf
```

To add to an existing share, or update a file in it:

```sh
okran add <share> handbook.pdf --replace
```

A space counts against your quota for as long as you keep it. The operator can turn new spaces off with `share.spaces`.

## Albums

Turn on "Visitors can add files" and anyone who can open the link can add to it. Their files are marked with the name they give. Only you can remove files, and what visitors add counts against your quota.

```sh
okran send photos/ --album
```

If the share has a password, visitors need it to add files too.

## Comments and approval

![Two comments, each pointing at a spot on a photo](../../assets/review.png)

Turn on "Comments and approval" and visitors can:

- leave a comment, under a name they give
- point at a spot on an image or a PDF page and comment there
- approve, or request a change

```sh
okran send poster.pdf --review
```

As the owner you answer, and resolve or reopen comments. An approval given before you changed the files is marked as such. If the instance can send mail and your address is confirmed, you are told when comments arrive.

A comment is up to 2000 characters, and a share holds up to 1000 of them.

## With end-to-end encryption

Albums and comments are not available on [encrypted shares](/docs/encryption). `okran add` cannot add to one either.
