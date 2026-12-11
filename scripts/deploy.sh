#!/usr/bin/env bash
#
# deploy.sh: build the HR API and the hr-portal SPA, then ship them to the IIS
# host over FTP(S).
#
# Pipeline:
#   1. Preflight   tools, config, git state, deploy lock
#   2. Test        dotnet test (skip with --skip-tests)
#   3. Build       dotnet publish + ng build, SPA copied into publish/wwwroot
#   4. Plan        hash every file and compare with the last successful deploy,
#                  so only changed files are uploaded (--full uploads everything)
#   5. Upload      app_offline.htm up, files in parallel with retries,
#                  app_offline.htm down
#   6. Verify      wait for /health and check deploy-info.json carries this commit
#
# Configuration comes from scripts/deploy.env (git-ignored; copy
# scripts/deploy.env.example). Variables already set in the environment win.
#
# Run `scripts/deploy.sh --help` for the options.

set -Eeuo pipefail
shopt -s inherit_errexit

# --------------------------------------------------------------------------- #
# Paths and defaults
# --------------------------------------------------------------------------- #
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
API_PROJECT="$ROOT_DIR/PL.API/PL.API.csproj"
SOLUTION="$ROOT_DIR/HR.sln"
PORTAL_DIR="$ROOT_DIR/hr-portal"
PORTAL_DIST="$PORTAL_DIR/dist/hr-portal/browser"
PUBLISH_DIR="$ROOT_DIR/publish"
STATE_DIR="$ROOT_DIR/.deploy"
LOG_DIR="$STATE_DIR/logs"
CONFIG_FILE="${DEPLOY_CONFIG:-$SCRIPT_DIR/deploy.env}"

# Files that must never leave this machine.
EXCLUDE_PATTERNS=(
  'appsettings.Development.json'
  'appsettings.*.example.json'
  '*.pdb'
)

DRY_RUN=0
ASSUME_YES=0
SKIP_TESTS=0
SKIP_BUILD=0
FULL_UPLOAD=0
PRUNE=0
ALLOW_DIRTY=0
VERBOSE=0

# --------------------------------------------------------------------------- #
# Output helpers
# --------------------------------------------------------------------------- #
IS_TTY=0; [[ -t 1 ]] && IS_TTY=1
if (( IS_TTY )) && [[ -z "${NO_COLOR:-}" ]]; then
  C_RESET=$'\e[0m'; C_BOLD=$'\e[1m'; C_DIM=$'\e[2m'
  C_RED=$'\e[31m'; C_GREEN=$'\e[32m'; C_YELLOW=$'\e[33m'; C_BLUE=$'\e[34m'
else
  C_RESET=''; C_BOLD=''; C_DIM=''; C_RED=''; C_GREEN=''; C_YELLOW=''; C_BLUE=''
fi

STEP_NO=0
step()  { STEP_NO=$((STEP_NO + 1)); printf '\n%s==> [%d] %s%s\n' "$C_BOLD$C_BLUE" "$STEP_NO" "$*" "$C_RESET"; }
info()  { printf '    %s\n' "$*"; }
ok()    { printf '    %s✔%s %s\n' "$C_GREEN" "$C_RESET" "$*"; }
warn()  { printf '    %s⚠ %s%s\n' "$C_YELLOW" "$*" "$C_RESET" >&2; }
die()   { printf '\n%s✖ %s%s\n' "$C_RED$C_BOLD" "$*" "$C_RESET" >&2; exit 1; }
debug() { (( VERBOSE )) && printf '    %s%s%s\n' "$C_DIM" "$*" "$C_RESET" || true; }

usage() {
  cat <<'EOF'
Usage: scripts/deploy.sh [options]

Build the HR API and hr-portal, then upload them to the IIS host over FTP(S).

Options:
  -n, --dry-run       Build and show what would be uploaded; touch nothing remote
  -y, --yes           Do not ask for confirmation before uploading
      --skip-tests    Do not run `dotnet test`
      --skip-build    Reuse the existing publish/ folder as it is
      --full          Upload every file, ignoring the last deploy's manifest
      --prune         Delete remote files the last deploy uploaded that are
                      no longer part of the build (old SPA chunks, etc.)
      --allow-dirty   Deploy even with uncommitted changes in the work tree
  -v, --verbose       Print every file as it is uploaded
  -h, --help          Show this help

Configuration (scripts/deploy.env, or the environment):
  FTP_HOST            FTP server host name                      (required)
  FTP_USER            FTP user name                             (required)
  FTP_PASS            FTP password                              (required)
  FTP_REMOTE_DIR      Site root on the server                   (default: /wwwroot)
  FTP_TLS             require | try | off                       (default: try)
  FTP_PARALLEL        Simultaneous uploads                      (default: 4)
  SITE_URL            Public URL, used for the health check     (optional)
  HEALTH_TIMEOUT      Seconds to wait for /health after deploy  (default: 180)
EOF
}

# --------------------------------------------------------------------------- #
# Argument parsing
# --------------------------------------------------------------------------- #
while (($#)); do
  case "$1" in
    -n|--dry-run)    DRY_RUN=1 ;;
    -y|--yes)        ASSUME_YES=1 ;;
    --skip-tests)    SKIP_TESTS=1 ;;
    --skip-build)    SKIP_BUILD=1 ;;
    --full)          FULL_UPLOAD=1 ;;
    --prune)         PRUNE=1 ;;
    --allow-dirty)   ALLOW_DIRTY=1 ;;
    -v|--verbose)    VERBOSE=1 ;;
    -h|--help)       usage; exit 0 ;;
    *)               usage >&2; die "Unknown option: $1" ;;
  esac
  shift
done

# --------------------------------------------------------------------------- #
# Logging, temp files, cleanup
# --------------------------------------------------------------------------- #
mkdir -p "$LOG_DIR"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
LOG_FILE="$LOG_DIR/deploy-$TIMESTAMP.log"
exec > >(tee -a >(sed -u 's/\x1b\[[0-9;]*m//g' >>"$LOG_FILE")) 2>&1

WORK_DIR="$(mktemp -d -t hr-deploy.XXXXXX)"
NETRC="$WORK_DIR/netrc"
SITE_OFFLINE=0

cleanup() {
  local code=$?
  rm -rf -- "$WORK_DIR"
  if (( code != 0 )); then
    printf '\n%sDeploy failed (exit %d). Full log: %s%s\n' "$C_RED" "$code" "$LOG_FILE" "$C_RESET" >&2
    if (( SITE_OFFLINE )); then
      printf '%sThe site is still showing app_offline.htm, on purpose: the server may hold a\n' "$C_YELLOW" >&2
      printf 'mix of old and new files. Fix the cause and run the script again; it uploads\n' >&2
      printf 'only what is still missing and then brings the site back.%s\n' "$C_RESET" >&2
    fi
  fi
}
trap cleanup EXIT
trap 'die "Interrupted."' INT TERM

# One deploy at a time from this checkout.
exec 9>"$STATE_DIR/deploy.lock"
flock -n 9 || die "Another deploy is already running from this checkout."

# MSBuild and the C# compiler leave build servers running; keep them from
# inheriting the lock (the 9>&- on each build command) and from lingering.
export MSBUILDDISABLENODEREUSE=1 DOTNET_CLI_USE_MSBUILD_SERVER=0 UseSharedCompilation=false

# run_quiet <command...>: send a noisy tool's output to the log file only, and
# show its last lines on the terminal if it fails. --verbose shows everything.
run_quiet() {
  if (( VERBOSE )); then "$@" 9>&-; return; fi
  local out="$WORK_DIR/cmd.out" code=0
  "$@" >"$out" 2>&1 9>&- || code=$?
  sed 's/\x1b\[[0-9;]*m//g' "$out" >>"$LOG_FILE"
  if (( code )); then
    printf '    %s%s failed; last lines of its output:%s\n' "$C_RED" "$1" "$C_RESET"
    grep -v -E 'warning (CS|NU|MSB)[0-9]+' "$out" | tail -n 30 | sed 's/^/      /'
  fi
  return "$code"
}

# --------------------------------------------------------------------------- #
# FTP helpers
# --------------------------------------------------------------------------- #
CURL_FTP_OPTS=()

# Percent-encode a path for an FTP URL, keeping the slashes.
url_path() {
  local LC_ALL=C s="$1" out='' c i
  for ((i = 0; i < ${#s}; i++)); do
    c="${s:i:1}"
    case "$c" in
      [a-zA-Z0-9.~_/-]) out+="$c" ;;
      *) printf -v c '%%%02X' "'$c"; out+="$c" ;;
    esac
  done
  printf '%s' "$out"
}

ftp_base() { printf 'ftp://%s%s' "$FTP_HOST" "$(url_path "${FTP_REMOTE_DIR%/}")"; }

# ftp_put <local file> <remote path relative to FTP_REMOTE_DIR>
ftp_put() {
  curl "${CURL_FTP_OPTS[@]}" --ftp-create-dirs -T "$1" "$(ftp_base)/$(url_path "$2")"
}

# ftp_delete <remote path relative to FTP_REMOTE_DIR>
ftp_delete() {
  curl "${CURL_FTP_OPTS[@]}" -o /dev/null -Q "DELE ${FTP_REMOTE_DIR%/}/$1" "ftp://$FTP_HOST/"
}

# --------------------------------------------------------------------------- #
# 1. Preflight
# --------------------------------------------------------------------------- #
step "Preflight"

for tool in curl sha256sum flock git; do
  command -v "$tool" >/dev/null || die "Missing required tool: $tool"
done
if (( ! SKIP_BUILD )); then
  for tool in dotnet npm; do
    command -v "$tool" >/dev/null || die "Missing required tool: $tool"
  done
fi

if [[ -f "$CONFIG_FILE" ]]; then
  # Only fill in what the environment did not already set.
  while IFS='=' read -r key value; do
    [[ "$key" =~ ^[A-Z_][A-Z0-9_]*$ ]] || continue
    [[ -n "${!key:-}" ]] && continue
    value="${value%$'\r'}"
    if [[ "$value" =~ ^\"(.*)\"$ || "$value" =~ ^\'(.*)\'$ ]]; then
      value="${BASH_REMATCH[1]}"
    fi
    printf -v "$key" '%s' "$value"
  done < <(grep -E '^[[:space:]]*[A-Z_][A-Z0-9_]*=' "$CONFIG_FILE" | sed -E 's/^[[:space:]]+//')
  ok "Config loaded from ${CONFIG_FILE#"$ROOT_DIR"/}"
  if [[ "$(stat -c %a "$CONFIG_FILE")" != 600 ]]; then
    warn "${CONFIG_FILE#"$ROOT_DIR"/} is readable by others; run: chmod 600 ${CONFIG_FILE#"$ROOT_DIR"/}"
  fi
elif (( ! DRY_RUN )); then
  die "No config at ${CONFIG_FILE#"$ROOT_DIR"/}. Copy scripts/deploy.env.example to scripts/deploy.env and fill it in."
fi

# The server reads its connection string and JWT key from this git-ignored file.
# Without it the deployed API would start with empty secrets and fail.
PROD_SETTINGS="$ROOT_DIR/PL.API/appsettings.Production.json"
[[ -f "$PROD_SETTINGS" ]] \
  || die "Missing PL.API/appsettings.Production.json. Copy PL.API/appsettings.Production.example.json and fill it in."
for setting in DefaultConnection Key; do
  grep -Eq "\"$setting\"[[:space:]]*:[[:space:]]*\"[^\"]+\"" "$PROD_SETTINGS" \
    || die "PL.API/appsettings.Production.json has no value for $setting."
done
ok "Production settings found"

FTP_REMOTE_DIR="${FTP_REMOTE_DIR:-/wwwroot}"
FTP_TLS="${FTP_TLS:-try}"
FTP_PARALLEL="${FTP_PARALLEL:-4}"
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-180}"
SITE_URL="${SITE_URL:-}"; SITE_URL="${SITE_URL%/}"

if (( ! DRY_RUN )); then
  for var in FTP_HOST FTP_USER FTP_PASS; do
    [[ -n "${!var:-}" ]] || die "$var is not set (see scripts/deploy.env.example)."
  done
fi
[[ "$FTP_PARALLEL" =~ ^[1-9][0-9]*$ ]] || die "FTP_PARALLEL must be a positive number."

# Credentials go to curl through a private netrc file, never the command line.
if [[ -n "${FTP_HOST:-}" ]]; then
  (umask 077; printf 'machine %s\nlogin %s\npassword %s\n' "$FTP_HOST" "${FTP_USER:-}" "${FTP_PASS:-}" >"$NETRC")
  CURL_FTP_OPTS=(--silent --show-error --fail --netrc-file "$NETRC"
                 --connect-timeout 20 --retry 3 --retry-delay 2 --retry-all-errors)
  case "$FTP_TLS" in
    require) CURL_FTP_OPTS+=(--ssl-reqd) ;;
    try)     CURL_FTP_OPTS+=(--ssl) ;;
    off)     warn "FTP_TLS=off: the password and files travel unencrypted." ;;
    *)       die "FTP_TLS must be require, try or off." ;;
  esac
fi

cd "$ROOT_DIR"
GIT_COMMIT="$(git rev-parse --short HEAD)"
GIT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if [[ -n "$(git status --porcelain)" ]]; then
  if (( ALLOW_DIRTY || DRY_RUN )); then
    warn "Work tree has uncommitted changes; the build will include them."
    GIT_COMMIT+="-dirty"
  else
    die "Work tree has uncommitted changes. Commit them, or pass --allow-dirty."
  fi
fi
ok "Deploying $GIT_BRANCH @ $GIT_COMMIT"
[[ -n "${FTP_HOST:-}" ]] && ok "Target ftp://$FTP_HOST${FTP_REMOTE_DIR}"

if [[ -z "${FTP_PASS:-}" ]]; then
  warn "FTP_PASS is not set: FTP login not checked."
else
  curl "${CURL_FTP_OPTS[@]}" --list-only -o /dev/null "$(ftp_base)/" \
    || die "Cannot log in to ftp://$FTP_HOST${FTP_REMOTE_DIR} (check host, user, password, FTP_TLS)."
  ok "FTP login works"
fi

# --------------------------------------------------------------------------- #
# 2. Tests
# --------------------------------------------------------------------------- #
if (( SKIP_TESTS || SKIP_BUILD )); then
  step "Tests (skipped)"
else
  step "Tests"
  run_quiet dotnet test "$SOLUTION" --configuration Release --nologo --verbosity quiet
  summary="$(grep -hoE '(Passed|Failed)!.*Total: *[0-9]+' "$WORK_DIR/cmd.out" 2>/dev/null | tail -n1 | tr -s ' ' || true)"
  ok "All tests passed${summary:+ (${summary#*- })}"
fi

# --------------------------------------------------------------------------- #
# 3. Build
# --------------------------------------------------------------------------- #
if (( SKIP_BUILD )); then
  step "Build (skipped, reusing publish/)"
  [[ -f "$PUBLISH_DIR/PL.API.dll" ]] || die "publish/ has no build in it; run without --skip-build."
else
  step "Build"

  info "dotnet publish PL.API (Release)"
  rm -rf -- "$PUBLISH_DIR"
  run_quiet dotnet publish "$API_PROJECT" --configuration Release --output "$PUBLISH_DIR" \
    --nologo --verbosity quiet -p:UseAppHost=false
  ok "API published"

  info "ng build hr-portal (production)"
  # Reinstall when the lockfile changed or node_modules came from another OS
  # (native packages such as esbuild only work on the platform they were installed on).
  install_stamp="$(uname -sm) node-$(node -p 'process.versions.modules') $(sha256sum <"$PORTAL_DIR/package-lock.json" | cut -c1-64)"
  stamp_file="$PORTAL_DIR/node_modules/.deploy-install-stamp"
  if [[ "$(cat "$stamp_file" 2>/dev/null)" != "$install_stamp" ]]; then
    info "Installing portal dependencies (npm ci)"
    (cd "$PORTAL_DIR" && run_quiet npm ci --no-audit --no-fund --loglevel=error)
    printf '%s\n' "$install_stamp" >"$stamp_file"
  fi
  rm -rf -- "$PORTAL_DIR/dist"
  (cd "$PORTAL_DIR" && run_quiet npm run --silent build -- --configuration production)
  [[ -f "$PORTAL_DIST/index.html" ]] || die "Angular build produced no $PORTAL_DIST/index.html"
  ok "Portal built"

  # The SPA owns wwwroot completely: drop whatever stale copy came from PL.API/wwwroot.
  rm -rf -- "$PUBLISH_DIR/wwwroot"
  cp -a "$PORTAL_DIST" "$PUBLISH_DIR/wwwroot"

  for pattern in "${EXCLUDE_PATTERNS[@]}"; do
    find "$PUBLISH_DIR" -type f -name "$pattern" -delete
  done
fi

# A stamp the health check reads back, so we know the server runs this build.
cat >"$PUBLISH_DIR/wwwroot/deploy-info.json" <<EOF
{
  "commit": "$GIT_COMMIT",
  "branch": "$GIT_BRANCH",
  "deployedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
}
EOF

# --------------------------------------------------------------------------- #
# 4. Plan
# --------------------------------------------------------------------------- #
step "Plan"

MANIFEST="$STATE_DIR/manifest-${FTP_HOST:-unknown}.sha256"
CURRENT="$WORK_DIR/current.sha256"
TO_UPLOAD="$WORK_DIR/upload.list"
TO_DELETE="$WORK_DIR/delete.list"

(cd "$PUBLISH_DIR" && find . -type f -printf '%P\0' | sort -z | xargs -0 sha256sum) >"$CURRENT"

if (( FULL_UPLOAD )) || [[ ! -f "$MANIFEST" ]]; then
  [[ -f "$MANIFEST" ]] || info "No manifest from an earlier deploy: uploading everything."
  cut -c67- "$CURRENT" >"$TO_UPLOAD"
else
  # Lines in CURRENT that are not in MANIFEST: new or changed files.
  comm -23 <(sort "$CURRENT") <(sort "$MANIFEST") | cut -c67- | sort >"$TO_UPLOAD"
fi

if [[ -f "$MANIFEST" ]]; then
  comm -13 <(cut -c67- "$CURRENT" | sort) <(cut -c67- "$MANIFEST" | sort) >"$TO_DELETE"
else
  : >"$TO_DELETE"
fi

# Ship the SPA's index.html after its new chunks so no visitor gets a page that
# points at files that are not there yet.
if grep -qx 'wwwroot/index.html' "$TO_UPLOAD"; then
  { grep -vx 'wwwroot/index.html' "$TO_UPLOAD" || true; echo 'wwwroot/index.html'; } >"$TO_UPLOAD.tmp"
  mv "$TO_UPLOAD.tmp" "$TO_UPLOAD"
fi

N_TOTAL=$(wc -l <"$CURRENT")
N_UPLOAD=$(wc -l <"$TO_UPLOAD")
N_STALE=$(wc -l <"$TO_DELETE")
BYTES=0
while IFS= read -r f; do BYTES=$((BYTES + $(stat -c %s "$PUBLISH_DIR/$f"))); done <"$TO_UPLOAD"

info "Build contains $N_TOTAL files"
info "To upload:  $N_UPLOAD files ($(numfmt --to=iec --suffix=B "$BYTES"))"
if (( PRUNE )); then
  info "To delete:  $N_STALE stale files"
elif (( N_STALE )); then
  info "Stale:      $N_STALE files left on the server (use --prune to delete them)"
fi
if (( VERBOSE || DRY_RUN )) && (( N_UPLOAD )); then
  head -n 40 "$TO_UPLOAD" | sed 's/^/      + /'
  if (( N_UPLOAD > 40 )); then info "      ... and $((N_UPLOAD - 40)) more"; fi
fi

if (( DRY_RUN )); then
  printf '\n%sDry run: nothing was uploaded. Output is in publish/.%s\n' "$C_GREEN$C_BOLD" "$C_RESET"
  exit 0
fi

if (( N_UPLOAD == 0 )) && ! (( PRUNE && N_STALE )); then
  printf '\n%sThe server is already up to date.%s\n' "$C_GREEN$C_BOLD" "$C_RESET"
  exit 0
fi

if (( ! ASSUME_YES )); then
  [[ -t 0 ]] || die "Not running in a terminal; pass --yes to deploy without confirmation."
  printf '\n%sUpload to %s now? The site is offline while it runs. [y/N] %s' "$C_BOLD" "$FTP_HOST" "$C_RESET"
  read -r reply
  [[ "$reply" =~ ^[Yy]([Ee][Ss])?$ ]] || die "Cancelled."
fi

# --------------------------------------------------------------------------- #
# 5. Upload
# --------------------------------------------------------------------------- #
step "Upload"

OFFLINE_PAGE="$WORK_DIR/app_offline.htm"
cat >"$OFFLINE_PAGE" <<'EOF'
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Updating…</title>
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f5f6f8;color:#333}
main{text-align:center}h1{font-size:1.4rem;margin:0 0 .5rem}p{margin:0;color:#666}</style></head>
<body><main><h1>We are updating the system</h1><p>Please try again in a minute.</p>
<p dir="rtl" lang="ar" style="margin-top:1rem">جاري تحديث النظام، برجاء المحاولة بعد دقيقة.</p></main></body></html>
EOF

info "Taking the site offline (app_offline.htm)"
ftp_put "$OFFLINE_PAGE" app_offline.htm
SITE_OFFLINE=1
sleep 3   # give IIS a moment to stop the app and release its file locks

DONE_LIST="$WORK_DIR/done.list"
FAIL_LIST="$WORK_DIR/fail.list"
: >"$DONE_LIST"; : >"$FAIL_LIST"

upload_one() {
  local rel="$1"
  if ftp_put "$PUBLISH_DIR/$rel" "$rel" 2>>"$WORK_DIR/curl-errors.log"; then
    printf '%s\n' "$rel" >>"$DONE_LIST"
    debug "↑ $rel"
  else
    printf '%s\n' "$rel" >>"$FAIL_LIST"
    printf '    %s✖ %s%s\n' "$C_RED" "$rel" "$C_RESET"
  fi
}

progress() {
  local done fail
  while :; do
    done=$(wc -l <"$DONE_LIST"); fail=$(wc -l <"$FAIL_LIST")
    printf '\r    %d/%d uploaded, %d failed ' "$done" "$N_UPLOAD" "$fail"
    (( done + fail >= N_UPLOAD )) && break
    sleep 1
  done
  echo
}

export -f upload_one ftp_put ftp_base url_path debug
export PUBLISH_DIR WORK_DIR DONE_LIST FAIL_LIST FTP_HOST FTP_REMOTE_DIR VERBOSE C_RED C_RESET C_DIM
export CURL_FTP_OPTS_STR="${CURL_FTP_OPTS[*]@Q}"

# The SPA index goes last and on its own, after every chunk it points at.
LAST=''
if [[ "$(tail -n1 "$TO_UPLOAD")" == wwwroot/index.html ]]; then
  LAST='wwwroot/index.html'
fi

if (( N_UPLOAD )); then
  if (( IS_TTY && ! VERBOSE )); then progress & PROGRESS_PID=$!; fi
  grep -vx -- "${LAST:-//none//}" "$TO_UPLOAD" | tr '\n' '\0' |
    xargs -0 -r -P "$FTP_PARALLEL" -I{} bash -c 'eval "CURL_FTP_OPTS=($CURL_FTP_OPTS_STR)"; upload_one "$1"' _ {}
  if [[ -n "$LAST" ]]; then
    if [[ -s "$FAIL_LIST" ]]; then
      echo "$LAST" >>"$FAIL_LIST"   # never publish an index whose chunks failed
    else
      upload_one "$LAST"
    fi
  fi
  if [[ -n "${PROGRESS_PID:-}" ]]; then wait "$PROGRESS_PID" 2>/dev/null || true; fi
fi

N_DONE=$(wc -l <"$DONE_LIST")
N_FAIL=$(wc -l <"$FAIL_LIST")

# Record what reached the server, even on a partial failure, so a rerun only
# sends what is still missing.
# New manifest = old entries for files not re-sent + current hashes of files sent.
touch "$MANIFEST"
awk -v done_f="$DONE_LIST" -v old_f="$MANIFEST" '
  FILENAME == done_f { sent[$0] = 1; next }
  FILENAME == old_f  { if (!(substr($0, 67) in sent)) print; next }
                     { if (substr($0, 67) in sent) print }
' "$DONE_LIST" "$MANIFEST" "$CURRENT" | sort -k2 >"$MANIFEST.new"
mv "$MANIFEST.new" "$MANIFEST"

if (( N_FAIL )); then
  sed 's/^/      /' "$WORK_DIR/curl-errors.log" 2>/dev/null | tail -n 10 || true
  die "$N_FAIL of $N_UPLOAD files failed to upload."
fi
ok "Uploaded $N_DONE files"

if (( PRUNE && N_STALE )); then
  info "Deleting $N_STALE stale files"
  pruned=0
  while IFS= read -r rel; do
    if ftp_delete "$rel" 2>/dev/null; then
      pruned=$((pruned + 1)); debug "✕ $rel"
      awk -v p="$rel" 'substr($0, 67) != p' "$MANIFEST" >"$MANIFEST.new"; mv "$MANIFEST.new" "$MANIFEST"
    else
      warn "Could not delete $rel"
    fi
  done <"$TO_DELETE"
  ok "Deleted $pruned stale files"
fi

info "Bringing the site back online"
ftp_delete app_offline.htm
SITE_OFFLINE=0
ok "Site is online"

# --------------------------------------------------------------------------- #
# 6. Verify
# --------------------------------------------------------------------------- #
if [[ -z "$SITE_URL" ]]; then
  step "Verify (skipped: SITE_URL is not set)"
else
  step "Verify"
  info "Waiting for $SITE_URL/health (first start applies EF migrations)"
  deadline=$((SECONDS + HEALTH_TIMEOUT))
  status=''
  until status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 "$SITE_URL/health")" && [[ "$status" == 200 ]]; do
    (( SECONDS >= deadline )) && die "/health did not return 200 within ${HEALTH_TIMEOUT}s (last status: ${status:-none}). Check the stdout logs on the server."
    sleep 5
  done
  ok "/health returned 200"

  live_commit="$(curl -s --max-time 15 "$SITE_URL/deploy-info.json?t=$TIMESTAMP" | sed -nE 's/.*"commit": *"([^"]+)".*/\1/p')"
  if [[ "$live_commit" == "$GIT_COMMIT" ]]; then
    ok "Live site reports commit $live_commit"
  else
    warn "Live site reports commit '${live_commit:-unknown}', expected $GIT_COMMIT (a CDN or browser cache may be serving an old copy)."
  fi
fi

printf '\n%s✔ Deployed %s @ %s to %s%s\n' "$C_GREEN$C_BOLD" "$GIT_BRANCH" "$GIT_COMMIT" "${SITE_URL:-$FTP_HOST}" "$C_RESET"
info "Log: ${LOG_FILE#"$ROOT_DIR"/}"
