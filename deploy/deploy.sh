#!/usr/bin/env bash
# Builds the latest commit of $BRANCH into a new release folder, switches
# /srv/apps/$APP/current to it, restarts the service and checks it answers.
# If the check fails it switches back to the previous release.
#
#   deploy.sh            deploy the latest main
#   deploy.sh rollback   switch back to the previous release
#
# Layout (see DEPLOY.md):
#   $BASE/repo.git     bare clone of the GitHub repo
#   $BASE/releases/    one folder per deploy, newest last
#   $BASE/current      symlink to the live release (the service runs from here)
set -euo pipefail

APP="${APP:-courtcheck}"
BASE="${BASE:-/srv/apps/$APP}"
BRANCH="${BRANCH:-main}"
PORT="${PORT:-3002}"
KEEP="${KEEP:-3}"
RESTART_CMD="${RESTART_CMD:-sudo systemctl restart $APP}"

# Corepack would otherwise stop to ask before downloading pnpm.
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0

log() { printf '\n==> %s\n' "$*"; }

restart_and_check() {
  $RESTART_CMD
  for _ in $(seq 1 30); do
    if curl -fsS -o /dev/null "http://127.0.0.1:$PORT/"; then return 0; fi
    sleep 1
  done
  return 1
}

switch_to() {
  ln -sfn "$1" "$BASE/current.new"
  mv -T "$BASE/current.new" "$BASE/current"
}

releases() { find "$BASE/releases" -mindepth 1 -maxdepth 1 -type d | sort; }

if [ "${1:-}" = "rollback" ]; then
  live="$(readlink -f "$BASE/current")"
  prev="$(releases | grep -vxF "$live" | awk -v live="$live" '$0 < live' | tail -n 1)"
  [ -n "$prev" ] || { echo "No earlier release to roll back to." >&2; exit 1; }
  log "Rolling back to $(basename "$prev")"
  switch_to "$prev"
  restart_and_check && log "Live: $(basename "$prev")" || { echo "Rolled back, but the site isn't answering." >&2; exit 1; }
  exit 0
fi

log "Fetching $BRANCH"
git --git-dir="$BASE/repo.git" fetch --prune origin "+refs/heads/$BRANCH:refs/heads/$BRANCH"
sha="$(git --git-dir="$BASE/repo.git" rev-parse --short=12 "$BRANCH")"
rel="$BASE/releases/$(date -u +%Y%m%d-%H%M%S)-$sha"
mkdir -p "$rel"
git --git-dir="$BASE/repo.git" archive "$BRANCH" | tar -x -C "$rel"

prev="$(readlink -f "$BASE/current" 2>/dev/null || true)"
if [ -n "$prev" ] && [ -d "$prev/.next/cache" ]; then
  log "Reusing the build cache from $(basename "$prev")"
  mkdir -p "$rel/.next"
  cp -a "$prev/.next/cache" "$rel/.next/cache"
fi

cd "$rel"
log "Installing dependencies"
pnpm install --frozen-lockfile
log "Building $sha"
pnpm build

log "Switching to $(basename "$rel")"
switch_to "$rel"
if restart_and_check; then
  log "Live: $(basename "$rel")"
else
  echo "The new release didn't answer on port $PORT." >&2
  if [ -n "$prev" ]; then
    echo "Switching back to $(basename "$prev")." >&2
    switch_to "$prev"
    restart_and_check || echo "The previous release isn't answering either." >&2
  fi
  exit 1
fi

log "Keeping the newest $KEEP releases"
releases | head -n "-$KEEP" | while read -r old; do
  [ "$(readlink -f "$BASE/current")" = "$old" ] || rm -rf "$old"
done
