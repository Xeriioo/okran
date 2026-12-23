#!/usr/bin/env bash
# Starts an image and checks it is the one that was meant: it answers, it knows
# its commit, and it serves the real web app.
set -euo pipefail

image=${1:?usage: image-smoke.sh <image>}
at=http://127.0.0.1:12923

docker run -d --name okran-smoke -p 12923:12923 "$image" > /dev/null
trap 'docker logs --tail 40 okran-smoke; docker rm -f okran-smoke > /dev/null' EXIT

for _ in $(seq 1 60); do
  curl -fsS "$at/health" > /dev/null 2>&1 && break
  sleep 0.5
done
health=$(curl -fsS "$at/health") || { echo "::error::the container never became healthy"; exit 1; }
curl -fsS "$at/openapi.json" > /dev/null

# `.git` is not in the build context, so the commit has to arrive as an argument.
case "$health" in
  *'"build_rev":"unknown"'*)
    echo "::error::build_rev is 'unknown': the build argument did not reach build.rs"
    exit 1
    ;;
esac

# The site, and not the page build.rs puts in when there is none.
case "$(curl -fsS "$at/")" in
  *"/assets/index-"*) ;;
  *)
    echo "::error::no fingerprinted bundle in the served page"
    exit 1
    ;;
esac
echo "healthy, $(grep -o '"build_rev":"[^"]*"' <<< "$health"), and serving the web app"
