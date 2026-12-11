#!/usr/bin/env bash
# Run on YOUR COMPUTER, from the repo root. Refreshes the statistics on the VPS,
# where downloads are fast, then copies the generated JSON back into data/.
# Commit and push the result, then deploy as usual.
#
#   deploy/refresh-data.sh            fetch every set and rebuild
#   deploy/refresh-data.sh ccsq       re-download court statistics only (all builds still run)
#
# The MoJ downloads stay on the server in /srv/apps/courtcheck/pipeline/.cache/.
set -euo pipefail

HOST="${HOST:-abu@77.216.236.13}"
REMOTE="/srv/apps/courtcheck"

cd "$(dirname "$0")/.."

echo "==> Syncing pipeline code to $HOST"
rsync -az --delete --exclude .cache --exclude __pycache__ --exclude '*.log' pipeline/ "$HOST:$REMOTE/pipeline/"

echo "==> Fetching and building on the server (low priority; the server is shared)"
ssh "$HOST" "export PATH=\$HOME/.local/bin:\$PATH && cd $REMOTE/pipeline && nice -n 10 ionice -c3 python3 -u fetch.py $* && nice -n 10 python3 -u build_crown.py && nice -n 10 python3 -u build_mags.py && nice -n 10 python3 -u build_county.py && nice -n 10 python3 -u build_family.py && nice -n 10 ionice -c3 python3 -u build_sentencing.py"

echo "==> Copying generated data back"
rsync -az "$HOST:$REMOTE/data/" data/

git status --short data/
echo "==> Done. Review the change, then commit and push it."
