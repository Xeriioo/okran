# okran-server

## 1.0.0

The first release under the name Okran. It continues Tessera 2.1.0, with a new name, a new logo and a new numbering.

### Coming from Tessera

- The image is `ghcr.io/xeriioo/okran`. The Tessera image stays where it is and gets no new versions.
- The terminal command is `okran` instead of `tess`, and the server binary is `okran-server`. The Arch package `okran-cli` replaces `tessera-cli`.
- Settings are spelled `OKRAN_…`. Those spelled `TESSERA_…` are still read, and `OKRAN_…` wins where both are set.
- With the `docker-compose.yml` from this repository, the volume is now `okran-data`. Keep the name `tessera-data` in your copy, and `name: tessera` at the top, or the server starts on an empty volume.

The database and its file name, existing links, encrypted shares, browser sessions and the sign-in saved by the command stay as they were. An instance with its own logo keeps it.

### Fixed

- The browser extension appears in English when the browser is set to a language it does not have. It was shown in Traditional Chinese.

Earlier versions were called Tessera. Their notes are with the [Tessera releases](https://github.com/Xeriioo/tessera/releases) and in this repository's history.
