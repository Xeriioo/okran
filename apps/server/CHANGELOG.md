# okran-server

## 1.3.0

### Minor Changes

- [#21](https://github.com/Xeriioo/okran/pull/21) [`470912d`](https://github.com/Xeriioo/okran/commit/470912d1d0bb156c83bd5dd2ff1a518062b2a6b9) Thanks [@Xeriioo](https://github.com/Xeriioo)! - `server.locked_settings` names settings, sections and storage backends that the admin panel cannot change. A value already saved from the panel for a locked setting is ignored.

## 1.2.0

### Minor Changes

- [#18](https://github.com/Xeriioo/okran/pull/18) [`2e13699`](https://github.com/Xeriioo/okran/commit/2e13699586d5cf9ea2003e1cdf64985e5bc08f51) Thanks [@Xeriioo](https://github.com/Xeriioo)! - A site named in `server.cors_allowed_origins` can make every call of the API from a browser, with an API key, a password or a management token, and read what an upload answers. The API description has an example for every field and shows the body of each refusal.

## 1.1.1

### Patch Changes

- [#12](https://github.com/Xeriioo/okran/pull/12) [`600db39`](https://github.com/Xeriioo/okran/commit/600db396b333912ba293cea31cb5ec6f7cd2ed46) Thanks [@Xeriioo](https://github.com/Xeriioo)! - `okran send` no longer carries on a send that another account began, and starts over when the share it was filling has been deleted. Both ended in "the requested resource does not exist", on every later run too. An empty `OKRAN_TOKEN` counts as not set.

## 1.1.0

### Minor Changes

- [#7](https://github.com/Xeriioo/okran/pull/7) [`9eb54e2`](https://github.com/Xeriioo/okran/commit/9eb54e269c93cfcce43cc36b51286178c96bb504) Thanks [@Xeriioo](https://github.com/Xeriioo)! - The browser extension is no longer part of Okran. The site, `okran send` and `curl` do what it did, and one that is already installed keeps working: the API it uses has not changed.

### Patch Changes

- [#5](https://github.com/Xeriioo/okran/pull/5) [`a9fcf9f`](https://github.com/Xeriioo/okran/commit/a9fcf9f948d7f851844d6b4a33f5d510826c5f6c) Thanks [@Xeriioo](https://github.com/Xeriioo)! - A new instance keeps its SQLite database in `okran.db`. The documentation link in the admin panel opens the documentation of Okran.

- [#6](https://github.com/Xeriioo/okran/pull/6) [`dff4e22`](https://github.com/Xeriioo/okran/commit/dff4e225d7e271e46ec16bdec67d84b4f06305c1) Thanks [@Xeriioo](https://github.com/Xeriioo)! - The server starts faster and uses less memory until the first link preview is drawn. People written to at once are listed in the order they were given.

- [#3](https://github.com/Xeriioo/okran/pull/3) [`65c9f23`](https://github.com/Xeriioo/okran/commit/65c9f2343e63f1ab116f9e05e8f44f2c09a99f84) Thanks [@Xeriioo](https://github.com/Xeriioo)! - The server refuses a rate limit of 0 for speed tests and breached password checks, as it already did for every other one. Set to 0, the limit locked everyone out or did nothing.

## 1.0.0

The first release of Okran.

### Fixed

- The browser extension appears in English when the browser is set to a language it does not have. It was shown in Traditional Chinese.
