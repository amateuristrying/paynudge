#!/bin/sh
set -eu
cd "$(dirname "$0")"
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if [ -f .env ]; then
 exec node --env-file=.env server/main.js
else
 exec node server/main.js
fi
