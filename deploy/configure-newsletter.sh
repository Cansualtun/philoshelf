#!/usr/bin/env bash
set -euo pipefail
umask 077
IFS= read -r key
[[ "$key" =~ ^re_[a-zA-Z0-9_-]{12,}$ ]] || { echo 'Invalid Resend key format' >&2; exit 1; }
file=/etc/philoshelf/newsletter.env
tmp=$(mktemp "${file}.XXXXXX")
trap 'rm -f "$tmp"' EXIT
{
  printf "RESEND_API_KEY='%s'\n" "$key"
  echo "NEWSLETTER_FROM='Philoshelf <bulten@philoshelf.com>'"
  echo 'NEWSLETTER_ORIGIN=https://links.philoshelf.com'
} > "$tmp"
mv "$tmp" "$file"
