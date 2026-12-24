#!/usr/bin/env bash
#
# The server, the web app and the Rust workspace carry one version. A release
# where they differ reports a version its notes do not.
set -euo pipefail

expected=$(node -p "require('./apps/server/package.json').version")
status=0
web=$(node -p "require('./apps/web/package.json').version")
if [ "$web" != "$expected" ]; then
  echo "::error file=apps/web/package.json::$web, expected $expected (fixed group)"
  status=1
fi
cargo=$(sed -n '/^\[workspace\.package\]/,/^\[/ s/^version = "\(.*\)"/\1/p' Cargo.toml)
if [ "$cargo" != "$expected" ]; then
  echo "::error file=Cargo.toml::$cargo, expected $expected; run scripts/sync-cargo-version.sh"
  status=1
fi
echo "version $expected"
exit "$status"
