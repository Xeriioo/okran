<p align="center">
  <img src="apps/web/public/icon-512.png" alt="" width="76" height="76" />
</p>

<h1 align="center">Okran</h1>

<p align="center">Self-hosted file sharing from the browser or the terminal. Shares delete themselves.</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#in-the-terminal">Terminal</a> ·
  <a href="#administration">Administration</a> ·
  <a href="https://okran.app/docs">Documentation</a> ·
  <a href="https://demo.okran.app">Demo</a> ·
  <a href="https://github.com/Xeriioo/okran/releases">Releases</a>
</p>

<p align="center">
  <a href="docs/images/okran.mp4"><img src="docs/images/film.webp" alt="A file is dropped on the page, uploads, and comes back as a code, a link and a QR code" width="100%" /></a>
</p>

<p align="center"><a href="docs/images/okran.mp4">Watch the whole film</a>, 34 seconds, no sound.</p>

Send files, a folder, a piece of code or a link, and get a short code and a URL. Whoever has either can open the share until it expires or runs out of downloads. Then it is deleted.

Okran is a single server binary with the web interface inside. It keeps its data in SQLite, PostgreSQL or MySQL, and files on disk or in object storage.

Try it on [demo.okran.app](https://demo.okran.app). Files there are limited to 2 MB and deleted within the hour.

## Install

```sh
docker run -d --name okran --restart unless-stopped \
  -p 12923:12923 -v okran-data:/data ghcr.io/xeriioo/okran:latest
```

Open <http://localhost:12923>. The first start creates an administrator and prints the password once:

```sh
docker logs okran | grep password
```

Anonymous uploads are on and there is no storage limit. Set a limit or turn them off before the server is reachable from the internet. The [public example](okran.public.env.example) lists what to change.

There is also a [Compose file](docker-compose.yml), and the [releases](https://github.com/Xeriioo/okran/releases) carry the server for running without Docker, with a [systemd unit](contrib/okran.service).

If you are moving from Tessera, see [Upgrading from Tessera](#upgrading-from-tessera).

## Sharing

<p align="center">
  <img src="docs/images/screenshot-share.png" alt="Five photos shared together, shown as a gallery" width="80%" />
</p>

Photos and videos open as a gallery, PDFs page by page, and code with its syntax highlighted. A share can have a lifetime, a number of downloads, a password, a title and a message. Several files download as one archive.

End-to-end encryption happens in the browser. The key is the part of the link after `#`, which the server never receives.

With an account, a share of files can also:

- be mailed to someone, and show whether they downloaded it;
- stay for good, with files added, replaced or removed behind the same link;
- take files from its visitors, for an album everyone fills;
- take comments and an approval, pinned to a spot on a picture or a PDF page.

<p align="center">
  <img src="docs/images/screenshot-review.png" alt="A picture with two numbered comments on it and the conversation beside it" width="80%" />
</p>

## Asking for files

A request link lets someone send you files without an account. What arrives is listed under that link, with who sent it and what you have not opened yet, and only you can see it. With email set up, you get a message once a delivery is complete.

<p align="center">
  <img src="docs/images/screenshot-received.png" alt="The received files page, with request links on the left and deliveries on the right" width="80%" />
</p>

## In the terminal

`okran` sends and fetches shares from Linux and Windows.

```sh
curl -fsSL https://github.com/Xeriioo/okran/releases/latest/download/install.sh | sh
okran login https://share.example.com
```

When a connection drops, running the same `okran send` again continues the upload where it stopped.

On Arch Linux, install the package from the [latest release](https://github.com/Xeriioo/okran/releases/latest) with `pacman -U`. For Windows, download the zip there.

<p align="center">
  <img src="docs/images/okran.gif" alt="Picking files in okran, sending them, and getting a link and a QR code" width="80%" />
</p>

```sh
okran                              # pick files in a full-screen view
okran send report.pdf --expires 7d
okran send photos/ --encrypt
git diff | okran send -            # recognised as a diff
okran send photos/ --album         # others can add theirs
okran send poster.pdf --review     # others can comment and approve
okran get P8D72PSF
okran add P8D72PSF report.pdf --replace
okran ls
okran rm P8D72PSF
```

In the full-screen view, Space marks files or folders, Ctrl-S reviews the selection and Enter sends it. F1 lists every key, and F3 opens the settings, where the animations can be turned off.

Without `okran`, `curl` works too and prints the link:

```sh
curl -T report.pdf https://share.example.com/
curl -T report.pdf -H 'X-Share-Expires: 1d' -H 'X-Share-Max-Downloads: 3' https://share.example.com/
```

## Administration

<p align="center">
  <img src="docs/images/screenshot-admin.png" alt="The administration dashboard" width="80%" />
</p>

`/admin` covers users, roles and quotas, every share on the instance, sign-in with GitHub, Discord or any OpenID Connect provider, storage, email, webhooks, malware scanning and branding. Most settings apply without a restart, and `okran-server settings` changes the same ones from the command line.

| Storage |  |
| --- | --- |
| Local disk | The default |
| S3-compatible | Tested with MinIO, Garage, RustFS, SeaweedFS, VersityGW and s3proxy |
| Azure Blob Storage | Tested with Azurite |
| Google Cloud Storage | Not covered by tests yet |
| WebDAV | Small files only, 64 KiB by default |

## Configuration

What the server needs before it starts comes from environment variables. The rest is in the admin panel.

```sh
OKRAN_SERVER__PORT=9000
OKRAN_SERVER__DATA_DIR=/var/lib/okran
OKRAN_DATABASE__URL=postgres://okran:secret@localhost/okran
```

Start from the [personal](okran.personal.env.example) or the [public](okran.public.env.example) example. [SETTINGS.md](apps/server/SETTINGS.md) describes every setting.

## Upgrading from Tessera

Okran was called Tessera up to Tessera 2.1.0, and its numbering started again at 1.0.0. Change the image to `ghcr.io/xeriioo/okran` and keep your volume and your settings: names starting with `TESSERA_` are still read. The database, links, encrypted shares and sessions stay as they are. The command `tess` is now `okran`, and finds the sign-in that `tess` saved.

## Development

You need Rust, Node.js and pnpm.

```sh
pnpm install
pnpm --filter web build
pnpm server:dev
```

The [documentation](docs/README.md) explains how the parts work, and [openapi.json](openapi.json) is the API contract. See [CONTRIBUTING.md](.github/CONTRIBUTING.md) to help, and [SECURITY.md](.github/SECURITY.md) to report a security problem.

## License

[AGPL-3.0](LICENSE). If you run a modified Okran for other people, you must offer them its source. See also the [privacy policy](docs/privacy.md) and the [content guidelines](docs/content-policy.md).

Okran started as a fork of [Limatura/tessera](https://github.com/Limatura/tessera) and is now developed on its own. The server's JPEG encoder is based in part on the work of the Independent JPEG Group.
