#!/usr/bin/env bash
set -euo pipefail

# Resolve the project directory so this script also works from another directory.
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$project_dir"

image="imagecoder:local"
output="${1:-imagecoder-$(date +%Y%m%d-%H%M%S).tar}"

if [[ $# -gt 1 ]]; then
    echo "Usage: bash build-docker.sh [output.tar]" >&2
    exit 1
fi
if [[ -e "$output" ]]; then
    echo "Output already exists; choose another filename: $output" >&2
    exit 1
fi

docker info >/dev/null
echo "Building $image ..."
docker build -t "$image" .
echo "Exporting $output ..."
docker save -o "$output" "$image"

echo "Done: $output"
echo "Deliver this tar together with the current compose.yaml."
