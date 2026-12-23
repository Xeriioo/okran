#!/bin/sh
# Writes the notes of one of this fork's releases to standard output: how to
# install each part, then the changesets added since the release before it.
#
#   scripts/release-notes.sh v1.0.1.7 Xeriioo/tessera
set -eu

tag=$1
repo=$2
version=${tag#v}
image="ghcr.io/$(printf '%s' "$repo" | tr '[:upper:]' '[:lower:]'):$version"
base="https://github.com/$repo/releases/download/$tag"
previous=$(git describe --tags --abbrev=0 --match 'v*.*.*.*' "$tag^" 2>/dev/null || true)

cat <<EOF
## Server and web

\`\`\`sh
docker pull $image
\`\`\`

The web interface is part of the image. Back up the database first: going back to an older version is not supported.

## Terminal client

Linux:

\`\`\`sh
curl -fsSL $base/install.sh | sh
\`\`\`

Arch Linux:

\`\`\`sh
curl -fLO $base/tessera-cli-$version-1-x86_64.pkg.tar.zst
sudo pacman -U ./tessera-cli-$version-1-x86_64.pkg.tar.zst
\`\`\`

Windows: \`tess-windows-x86_64.zip\` below. \`SHA256SUMS\` covers every file.
EOF

# A changeset edited since still describes what changed, so it counts too.
changes=$(git diff --diff-filter=AM --name-only "${previous:-$(git rev-list --max-parents=0 "$tag" | tail -n 1)}" "$tag" -- '.changeset/*.md' ':!.changeset/README.md')
if [ -n "$changes" ]; then
	printf '\n## Changes\n'
	for file in $changes; do
		printf '\n'
		# Everything after the front matter
		git show "$tag:$file" | awk 'n >= 2 { if (started || NF) { started = 1; print } } /^---$/ && n < 2 { n++ }'
	done
fi

if [ -n "$previous" ]; then
	printf '\n[All commits since %s](https://github.com/%s/compare/%s...%s)\n' "$previous" "$repo" "$previous" "$tag"
fi
