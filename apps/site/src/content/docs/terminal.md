---
title: Terminal
description: Install okran, sign in, and send and fetch shares from a shell or the full-screen view.
---

`okran` is the command line client. It runs on Linux and Windows. There is no macOS build.

## Install

Linux, x86_64 or aarch64:

```sh
curl -fsSL https://github.com/Xeriioo/okran/releases/latest/download/install.sh | sh
```

The script checks the download against the release's checksums and installs to `~/.local/bin`. To choose the version or directory:

```sh
curl -fsSL https://github.com/Xeriioo/okran/releases/latest/download/install.sh \
  | sh -s -- --version 1.1.0 --dir ~/bin
```

On Arch Linux (x86_64), download the `.pkg.tar.zst` from the [latest release](https://github.com/Xeriioo/okran/releases/latest) and install it. It includes shell completions.

```sh
sudo pacman -U okran-cli-*.pkg.tar.zst
```

On Windows, download `okran-windows-x86_64.zip` from the same page, unpack `okran.exe` and put its folder on your `PATH`.

### Completions

```sh
okran completions bash > ~/.local/share/bash-completion/completions/okran
```

```sh
okran completions fish > ~/.config/fish/completions/okran.fish
```

`zsh`, `elvish` and `powershell` work the same way; write the output where your shell looks for completions.

## Sign in

```sh
okran login share.example.com
```

This opens your browser and shows a code. Approve the machine there and the token is saved. A bare host name means HTTPS. Other ways:

- `--no-browser` only prints the link, to open on another device.
- `--password` asks for your password in the terminal.
- `--with-token` reads an API token from standard input, for scripts.

```sh
okran login share.example.com --with-token < token.txt
```

You can send and fetch without signing in if the instance allows anonymous uploads: add `--server https://share.example.com`. Listing, editing, spaces and requests need an account.

## Send

```sh
okran send report.pdf                  # one file
okran send photos/                     # everything under a folder, as one share
okran send a.pdf b.pdf --title "Q3"    # several files
okran send poster.pdf --expires 24h --max-uses 3 --qr --copy
okran send --link https://example.com/a/very/long/address
```

The link is printed on standard output.

| Option | What it does |
| --- | --- |
| `--title`, `--message` | shown on the share page |
| `--expires` | `30m`, `24h`, `7d`, `2w` or `never`; a bare number is hours |
| `--max-uses <N>` | how many times it can be retrieved |
| `--password` | asks for a password, or reads `OKRAN_PASSWORD` |
| `--name <NAME>` | a readable link; needs `--password` |
| `--encrypt` | [end-to-end encryption](/docs/encryption) |
| `--language <LANG>` | the language of a note |
| `--qr`, `--copy` | show a QR code, put the link on the clipboard |
| `--mail <ADDRESS>` | mail the link; repeat for more people |
| `--keep-metadata` | keep photo location and camera details |
| `--space`, `--album`, `--review` | see [working together](/docs/collaborate) |
| `--to <LINK>`, `--from <NAME>`, `--as <ITEM>` | answer a [request link](/docs/requests) |

Large files go up in pieces. If an upload stops, run the same command again and it continues where it was, as long as the files have not changed and the server still holds the upload (24 hours by default).

## Get

```sh
okran get https://share.example.com/s/CODE
okran get https://share.example.com/s/CODE --output ~/Downloads
okran get CODE --server https://share.example.com
```

Files are written to the current directory unless `--output` says otherwise. A note goes to standard output. A protected share asks for its password, or reads `OKRAN_PASSWORD`.

## Your shares

```sh
okran ls                                 # code, expiry, retrievals left, name
okran add <share> notes.txt              # add files behind the same link
okran add <share> notes.txt --replace    # replace the file of the same name
okran edit <share> --expires 7d
okran rm <share>
```

`<share>` is a code or a whole link. `okran edit` takes `--title`, `--message`, `--name`, `--expires`, `--max-uses` (`0` for no limit), `--password` or `--no-password`, `--publish`, and `--space`, `--album`, `--review` with their `--no-` forms. An empty title, message or name clears it.

## Requests

```sh
okran request new "Photos from Saturday" --accept jpg,png --max-size 500MB
okran request ls
okran request close <link>
okran request open <link>
okran request rm <link>
```

`okran request new` takes `--message`, `--expires` (7 days by default, up to `90d`), `--max-answers`, `--max-size`, `--item` (repeat it), `--accept`, `--password`, `--qr`, `--copy` and `--mail`.

## Pipes

`-` reads a note from standard input, and `get` writes notes to standard output.

```sh
journalctl -u okran -n 100 | okran send - --expires 1h
git diff | okran send - --language diff
okran get https://share.example.com/s/CODE | less
```

## Full-screen view

Run `okran` with no arguments in a terminal. It shows your files and your shares on two tabs. Move with the arrows, mark with Space, press Ctrl-S to review the selection and Enter to send it.

| Key           | Action                            |
| ------------- | --------------------------------- |
| Enter         | open a folder, or send a file     |
| → and ←       | into a folder, up one folder      |
| Tab           | switch between Files and Shares   |
| Space, Ctrl-A | mark one, mark all                |
| typing        | filter the folder                 |
| Ctrl-F        | find under this folder            |
| Ctrl-L        | go to a path                      |
| Ctrl-S        | send what is marked               |
| Ctrl-N        | send text or a link               |
| Ctrl-G        | download a link here              |
| Ctrl-Y        | copy the path or the share's link |
| Del           | delete the share                  |
| Ctrl-T        | show dotfiles                     |
| F1            | all keys                          |
| F3            | settings                          |
| F4            | transfers                         |
| F6            | sort by name, age or size         |
| Ctrl-Q        | quit                              |

The mouse works too: click to pick a row, double-click to open or send, right-click for a menu. Pasting a share link downloads it into the current folder.

For Vim-style keys, choose them in the settings (F3): `j` and `k` move, `h` and `l` change folder, `/` filters, `s` sends, `y` copies, `q` quits, `?` lists the rest.

## Settings

`okran` keeps its settings in `~/.config/okran/config.toml`, or `%APPDATA%\okran\config.toml` on Windows. `login` writes `server` and `token`; the settings screen writes the `ui` table.

```toml
server = "https://share.example.com/"
token = "tsk_..."

[ui]
keys = "vim" # or "standard"
mouse = true
show_hidden = false
sort = "modified" # "name", "modified" or "size"
motion = true # animations

[ui.bindings]
send = "ctrl-x"
```

The names for `ui.bindings` are `up`, `down`, `page_up`, `page_down`, `half_page_up`, `half_page_down`, `top`, `bottom`, `open`, `into`, `parent`, `back`, `forward`, `mark`, `mark_all`, `filter`, `find`, `go_to`, `send`, `new`, `get`, `copy`, `delete`, `refresh`, `toggle_hidden`, `sort`, `toggle_mouse`, `next_tab`, `previous_tab`, `help`, `settings`, `transfers` and `quit`. A value is one key or a list of keys, written like `k`, `ctrl-s`, `alt-x`, `f5` or `space`.

`--server` and `--token`, or `OKRAN_SERVER` and `OKRAN_TOKEN`, override the saved instance and token. The saved token is only sent to the instance it was saved for.

## curl without okran

Uploading needs nothing but curl:

```sh
curl -T report.pdf https://share.example.com/
```

```sh
echo "hello" | curl -T - https://share.example.com/
```

The answer is the link. More options in the [API page](/docs/api#upload-with-curl).
