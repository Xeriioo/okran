#!/usr/bin/env bash
# Runs the object store suites (`tests/it/object_store*.rs`) against every store
# the server claims to work with.
#
#   object-stores.sh start   starts them all, and creates two buckets in each
#   object-stores.sh test    runs every suite, one process per store
#   object-stores.sh logs    what each store said, for a failed run
#
# The stores start side by side and so do the suites: each has a port and a
# bucket of its own, and most of the time goes to waiting for them.
set -euo pipefail

export key_id=okrantest secret=okran-test-secret
export rclone=rclone/rclone:1.76.1
# Azurite's public development account, not a secret.
export azure_account=devstoreaccount1
export azure_key='Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw=='

stores=(garage rustfs azurite webdav minio seaweed versity s3proxy)
logs=${RUNNER_TEMP:-/tmp}/object-stores
mkdir -p "$logs"

answers() {
  for _ in $(seq 1 120); do
    curl -s -o /dev/null "$1" && return
    sleep 0.5
  done
  echo "::error::nothing answers on $1"
  return 1
}

# rclone and not MinIO's `mc`, whose image is gone.
s3_buckets() {
  docker run --rm --network host --entrypoint sh "$rclone" -euc '
    for name in okran okran-cold; do
      rclone mkdir ":s3,provider=Other,access_key_id='"$key_id"',secret_access_key='"$secret"',endpoint='"'http://127.0.0.1:$1'"':$name"
    done'
}

start_garage() {
  cat > "$logs/garage.toml" <<'EOF'
metadata_dir = "/tmp/meta"
data_dir = "/tmp/data"
db_engine = "sqlite"
replication_factor = 1
rpc_bind_addr = "[::]:3901"
rpc_public_addr = "127.0.0.1:3901"

[s3_api]
s3_region = "garage"
api_bind_addr = "[::]:3900"
EOF
  docker run -d --name okran-garage -p 3900:3900 \
    -v "$logs/garage.toml:/etc/garage.toml:ro" \
    -e GARAGE_RPC_SECRET="$(openssl rand -hex 32)" \
    -e GARAGE_DEFAULT_ACCESS_KEY="$key_id" -e GARAGE_DEFAULT_SECRET_KEY="$secret" \
    -e GARAGE_DEFAULT_BUCKET=okran \
    dxflrs/garage:v2.6.0 /garage server --single-node --default-bucket
  answers http://127.0.0.1:3900
  for _ in $(seq 1 60); do
    docker exec okran-garage /garage status > /dev/null 2>&1 && break
    sleep 0.5
  done
  docker exec okran-garage /garage bucket create okran-cold
  docker exec okran-garage /garage bucket allow --read --write --owner okran-cold --key "$key_id"
}

# Stricter than Garage on multipart.
start_rustfs() {
  docker run -d --name okran-rustfs -p 19002:9000 \
    -e RUSTFS_ACCESS_KEY="$key_id" -e RUSTFS_SECRET_KEY="$secret" \
    rustfs/rustfs:1.1.0
  answers http://127.0.0.1:19002
  s3_buckets 19002
}

# Containers are created with a Shared Key signature. `LC_ALL=C` keeps `date`
# in English.
start_azurite() {
  docker run -d --name okran-azurite -p 31000:10000 \
    mcr.microsoft.com/azure-storage/azurite:3.38.0 \
    azurite-blob --blobHost 0.0.0.0 --skipApiVersionCheck
  local at=http://127.0.0.1:31000/$azure_account version=2021-08-06
  answers "$at"
  local hexkey name date to_sign signature
  hexkey=$(printf '%s' "$azure_key" | openssl base64 -d -A | od -An -v -tx1 | tr -d ' \n')
  for name in okran okran-cold; do
    date=$(LC_ALL=C TZ=GMT date '+%a, %d %b %Y %H:%M:%S GMT')
    to_sign="PUT\n\n\n\n\n\n\n\n\n\n\n\nx-ms-date:$date\nx-ms-version:$version\n/$azure_account/$azure_account/$name\nrestype:container"
    signature=$(printf '%b' "$to_sign" | openssl dgst -sha256 -mac HMAC \
      -macopt "hexkey:$hexkey" -binary | openssl base64 -A)
    curl -sS --fail-with-body -X PUT "$at/$name?restype=container" -H "Content-Length: 0" \
      -H "x-ms-date: $date" -H "x-ms-version: $version" \
      -H "Authorization: SharedKey $azure_account:$signature"
  done
}

# No `--user`: reqwest rejects credentials in URLs.
start_webdav() {
  docker run -d --name okran-webdav -p 18080:8080 "$rclone" serve webdav /data --addr :8080
  answers http://127.0.0.1:18080/
  local name
  for name in okran okran-cold; do
    curl -sS --fail-with-body -X MKCOL "http://127.0.0.1:18080/$name"
  done
}

# Official MinIO images are gone; pgsty/minio is the maintained fork.
start_minio() {
  docker run -d --name okran-minio -p 19100:9000 \
    -e MINIO_ROOT_USER="$key_id" -e MINIO_ROOT_PASSWORD="$secret" \
    pgsty/minio:RELEASE.2026-08-04T00-00-00Z server /data
  answers http://127.0.0.1:19100
  s3_buckets 19100
}

# Needs `-s3.config` for auth; the default `-volume.max` runs out of slots.
start_seaweed() {
  cat > "$logs/seaweed.json" <<EOF
{"identities":[{"name":"okran",
  "credentials":[{"accessKey":"$key_id","secretKey":"$secret"}],
  "actions":["Admin","Read","Write","List","Tagging"]}]}
EOF
  docker run -d --name okran-seaweed -p 18333:8333 \
    -v "$logs/seaweed.json:/s3.json:ro" \
    chrislusf/seaweedfs:4.59 \
    server -s3 -s3.port=8333 -s3.config=/s3.json -dir=/data -volume.max=30
  answers http://127.0.0.1:18333
  s3_buckets 18333
}

start_versity() {
  docker run -d --name okran-versity -p 18111:7070 \
    -e ROOT_ACCESS_KEY_ID="$key_id" -e ROOT_SECRET_ACCESS_KEY="$secret" \
    versity/versitygw:v1.12.0 posix /tmp/vgw
  answers http://127.0.0.1:18111
  s3_buckets 18111
}

# By digest: release 4.3.0.
start_s3proxy() {
  docker run -d --name okran-s3proxy -p 18090:80 \
    -e S3PROXY_AUTHORIZATION=none -e S3PROXY_ENDPOINT=http://0.0.0.0:80 \
    -e JCLOUDS_PROVIDER=filesystem -e JCLOUDS_FILESYSTEM_BASEDIR=/data \
    andrewgaul/s3proxy@sha256:5158d3f0ffb7412b44017819219e2b261bfad2ea2e94d845ce6306a40a30fc1b
  answers http://127.0.0.1:18090
  s3_buckets 18090
}

suite() {
  cargo nextest run --locked -p okran-server --test it --all-features --profile stores \
    --run-ignored all "$@"
}
both='test(/^object_store(_multipart)?::/)'

# s3 <port> [region]. Credentials even where the store takes none:
# `skip_signature` is ignored by multipart, which then asks EC2's metadata.
s3() {
  export OKRAN_TEST_STORAGE_URL=s3://okran OKRAN_TEST_STORAGE_URL_SECOND=s3://okran-cold
  export AWS_ACCESS_KEY_ID=$key_id AWS_SECRET_ACCESS_KEY=$secret
  export AWS_REGION=${2:-us-east-1} AWS_ENDPOINT=http://127.0.0.1:$1
  export AWS_ALLOW_HTTP=true AWS_VIRTUAL_HOSTED_STYLE_REQUEST=false
  suite -E "$both"
}

test_garage() { s3 3900 garage; }
test_rustfs() { s3 19002; }
test_minio() { s3 19100; }
test_seaweed() { s3 18333; }
test_versity() { s3 18111; }
test_s3proxy() { s3 18090; }

test_azurite() {
  export OKRAN_TEST_STORAGE_URL=azure://okran OKRAN_TEST_STORAGE_URL_SECOND=azure://okran-cold
  export AZURE_STORAGE_ACCOUNT_NAME=$azure_account AZURE_STORAGE_ACCOUNT_KEY=$azure_key
  export AZURE_STORAGE_ENDPOINT=http://127.0.0.1:31000/$azure_account AZURE_ALLOW_HTTP=true
  suite -E "$both"
}

# No multipart; serial because concurrent first writes race on MKCOL.
test_webdav() {
  export OKRAN_TEST_STORAGE_URL=http://127.0.0.1:18080/okran
  export OKRAN_TEST_STORAGE_URL_SECOND=http://127.0.0.1:18080/okran-cold
  export OKRAN_TEST_STORAGE_OPTIONS=allow_http=true
  suite --test-threads 1 -E 'test(/^object_store::/)'
}

# Runs `<step>_<store>` for every store at once, then prints each one's output
# whole, so that the logs do not interleave.
everywhere() {
  local step=$1 store failed=() pids=()
  for store in "${stores[@]}"; do
    (set -e; "${step}_$store") > "$logs/$step-$store.log" 2>&1 &
    pids+=($!)
  done
  for i in "${!stores[@]}"; do
    store=${stores[$i]}
    wait "${pids[$i]}" || failed+=("$store")
    echo "::group::$step $store"
    cat "$logs/$step-$store.log"
    echo "::endgroup::"
  done
  if [ "${#failed[@]}" -gt 0 ]; then
    echo "::error::could not $step: ${failed[*]}"
    exit 1
  fi
}

case "${1:-}" in
  start) everywhere start ;;
  test) everywhere test ;;
  logs)
    for store in "${stores[@]}"; do
      echo "::group::$store"
      docker logs --tail 80 "okran-$store" 2>&1 || true
      echo "::endgroup::"
    done
    docker ps -a --format '{{.Names}}\t{{.Status}}\t{{.Ports}}' || true
    ;;
  *)
    echo "usage: object-stores.sh start|test|logs" >&2
    exit 2
    ;;
esac
