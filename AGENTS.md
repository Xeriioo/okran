# Working on Tessera

Self-hosted file sharing: one Rust server with the web app embedded in it, and clients of the same API.

## Layout

- `apps/server`: the server. Every business rule lives here.
- `apps/web`: the React app, with the admin panel under `/admin`. Its standards are in [apps/web/.claude/CLAUDE.md](apps/web/.claude/CLAUDE.md), its look in [apps/web/DESIGN.md](apps/web/DESIGN.md).
- `apps/cli`: `tess`, the command line and full-screen client.
- `apps/extension`: the browser extension.
- `apps/dev`: fake sign-in providers and scanner for local work.
- `crates/`, `packages/`: code shared between them.
- `docs/`: how the server behaves and why. Read the page for the area you are changing.

## Rules

- [CONTRIBUTING.md](.github/CONTRIBUTING.md) has the setup, the checks CI runs and how releases work.
- Commit messages follow Conventional Commits. A change people will notice needs a changeset.
- Generated files are committed and compared in CI: `openapi.json`, `packages/api/src/schema.d.ts`, `docs/schema/` and the `wasm` folders. Regenerate them, never edit them.
- A write transaction on the database starts with `db::begin_write`, or SQLite refuses the second of two people writing at once.
- `pnpm fix` formats and lints the web code; `cargo +nightly fmt` the Rust code.
