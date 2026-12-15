#!/bin/sh
set -eu

# Serialize values as JSON instead of interpolating unescaped text into JavaScript.
# Only explicitly public settings are exported; never export a client secret.
config_file=/usr/share/nginx/html/config.js
temporary_file=$(mktemp /usr/share/nginx/html/.config.js.XXXXXX)
trap 'rm -f "$temporary_file"' EXIT
{
    printf 'window.APP_CONFIG = '
    jq -cn --arg id "${FHIR_CLIENT_ID:-}" --arg url "${FHIR_SERVER_URL:-}" \
        '{CLIENT_ID: $id, FHIR_SERVER_URL: $url}'
    printf ';\n'
} > "$temporary_file"
chmod 644 "$temporary_file"
mv "$temporary_file" "$config_file"
echo '[ImageCoder] Public runtime configuration generated.'
