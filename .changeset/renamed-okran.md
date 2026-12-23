---
"okran-server": major
"web": major
"extension": major
---

Tessera is now called Okran. The project it was forked from is still active under the old name, and the two were easy to confuse.

It also has a new logo, a sun over the sea of dots from the home page. An instance with its own logo keeps it.

What changes when you upgrade:

- The image is `ghcr.io/xeriioo/okran`. The old one stays where it is and gets no new versions.
- The terminal command is `okran` instead of `tess`, and the server binary is `okran-server`. The Arch package `okran-cli` replaces `tessera-cli`.
- Settings are spelled `OKRAN_…`. Those spelled `TESSERA_…` are still read, and `OKRAN_…` wins where both are set.

What stays as it was: the database and its default file name, existing links, encrypted shares, browser sessions, and the sign-in the command saved.

With the `docker-compose.yml` from this repository, the volume is now `okran-data`. Keep the name `tessera-data` in your copy, and `name: tessera` at the top, or the server starts on an empty volume.
