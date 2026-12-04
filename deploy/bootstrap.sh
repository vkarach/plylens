#!/usr/bin/env bash
set -euo pipefail

# One-time server setup for the static plylens site. Run as the deploy user.
mkdir -p "$HOME/projects/plylens/releases" "$HOME/projects/plylens/extension"

echo "bootstrap done."
echo "public access (needs sudo once), run from the repo checkout or after copying the conf:"
echo "  sudo cp plylens.vkarach.com.conf /etc/nginx/conf.d/ && sudo nginx -t && sudo systemctl reload nginx"
echo "the site answers only after the first CI deploy creates ~/projects/plylens/current"
