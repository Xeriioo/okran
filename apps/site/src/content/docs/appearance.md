---
title: Appearance
description: Set the instance's name, language, colours and link preview card.
---

Everything here is in the admin panel under Settings and applies without a restart.

## Name and language

| Setting            | Default | Meaning                                   |
| ------------------ | ------- | ----------------------------------------- |
| `site.title`       | `Okran` | the instance's name, up to 100 characters |
| `site.description` | empty   | a short description, up to 300 characters |
| `site.language`    | `en`    | the instance's language: `en` or `fr`     |

Link previews and mail are written in `site.language`. The web app opens in it for first-time visitors; someone who has already visited keeps the language they had.

## Colours

| Setting | Values | Default |
| --- | --- | --- |
| `appearance.mode` | `light`, `dark`, `system` | `system` |
| `appearance.theme` | `default`, `graphite`, `sepia`, `matsu`, `cosmic`, `slate`, `vintage` | `default` |
| `appearance.accent` | `ink`, `violet`, `rose`, `orange`, `amber`, `green`, `teal`, `blue` | `ink` |

These are the instance's defaults. People can choose their own on their account page, and their choice wins.

```sh
okran-server settings set appearance.theme graphite
okran-server settings set appearance.accent teal
```

## Link preview card

When a link is pasted into a chat, Okran draws a card for it. The "Link preview card" page in the panel lets you replace the layout (`og.layout`) and previews the result. Leave it empty for the built-in card. The layout accepts `div`, `span` and inline SVG, styled with `style` or `tw`, and nothing that loads from another server.

Set [`server.public_url`](/docs/reverse-proxy) so cards carry the right address.

More in [the appearance notes](/docs/internals/appearance) and [the link preview notes](/docs/internals/link-previews).
