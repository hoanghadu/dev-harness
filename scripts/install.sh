#!/bin/sh
# DevHarness installer. Usage:
#   install.sh install | update | verify [release-id] | doctor | disable | remove | restore BACKUP | backups
#
# doctor looks at everything a review needs, and writes nothing.
# Only update uses the network: it downloads the newest published release and runs its install.
# It manages only the files in $FILES below $HOME/.dev-harness, and the active rule
# $HOME/.claude/rules/dev-harness.md. Every change first saves a verified backup in
# $HOME/.dev-harness-backups (private to you). It never follows links and never deletes
# a file it does not manage.
# Exit codes: 0 success, 1 failed or incomplete, 2 wrong usage, 3 conflict (nothing changed).
set -eu
LC_ALL=C; export LC_ALL

# The package inventory. The manifest is checked against this list, not the other way round.
FILES="ARCHITECTURE.md CHANGELOG.md LIMITATIONS.md README.md VERSION docs/installation.md docs/rollback.md docs/sandbox-compatibility.md docs/troubleshooting.md rules/development.md rules/planning.md rules/review.md scripts/codex-evidence.mjs scripts/codex-evidence.sh scripts/install.sh templates/project-guardrails.md tests/acceptance-cases.md tests/run.mjs"
PKG=.dev-harness
RULE=.claude/rules/dev-harness.md
STORE=.dev-harness-backups
repo=hoanghadu/dev-harness

say() { printf '%s\n' "$*"; }
die() { say "Stopped: $*" >&2; exit 1; }
if command -v sha256sum >/dev/null 2>&1; then hasher() { sha256sum; }
elif command -v shasum >/dev/null 2>&1; then hasher() { shasum -a 256; }
else die "shasum or sha256sum is required"; fi
sum() { # hash of an ordinary file; fails if it cannot be read
  [ -r "$1" ] || return 1
  s=$(hasher < "$1") || return 1
  s=${s%% *}; [ ${#s} -eq 64 ] || return 1; printf '%s' "$s"
}
mode() { stat -c %a "$1" 2>/dev/null || stat -f %Lp "$1"; }
managed() { for m in $FILES SHA256SUMS; do say "$PKG/$m"; done; say "$RULE"; }
is_managed() { for m in $(managed); do [ "$m" != "$1" ] || return 0; done; return 1; }
in_package() { for m in $FILES; do [ "$m" != "$1" ] || return 0; done; return 1; }
right_mode() { case $1 in *.sh) printf 755 ;; *) printf 644 ;; esac; }

# ---- path safety: every folder between $home and a file must be a real folder you own
unsafe() { # relative path -> prints the reason and succeeds if the path is unsafe
  p=$home; rest=$1
  while [ "${rest#*/}" != "$rest" ]; do
    p="$p/${rest%%/*}"; rest=${rest#*/}
    if [ -L "$p" ]; then say "$p is a link"; return 0; fi
    [ -e "$p" ] || return 1
    if [ ! -d "$p" ]; then say "$p is not a folder"; return 0; fi
    if [ ! -O "$p" ]; then say "$p belongs to another user"; return 0; fi
  done
  p="$p/$rest"
  if [ -L "$p" ]; then say "$p is a link"; return 0; fi
  if [ -e "$p" ] && [ ! -f "$p" ]; then say "$p is not an ordinary file"; return 0; fi
  if [ -e "$p" ] && [ ! -O "$p" ]; then say "$p belongs to another user"; return 0; fi
  return 1
}
require_safe() { if why=$(unsafe "$1"); then die "$why. Nothing was written to it."; fi; }
state() { # "-" if absent, otherwise hash:mode
  if [ ! -e "$home/$1" ]; then printf -- -; return 0; fi
  c=$(sum "$home/$1") && a=$(mode "$home/$1") || die "cannot read $home/$1"
  printf '%s:%s' "$c" "$a"
}
version_here() { # installed version, read only if the path is safe
  if unsafe "$PKG/VERSION" >/dev/null || [ ! -f "$home/$PKG/VERSION" ]; then say unknown; else cat "$home/$PKG/VERSION"; fi
}

# ---- manifest: exact inventory, valid hashes, ordinary files, matching contents
check_package() { # folder -> prints problems, fails if there are any
  root=$1; bad=0; seen=" "
  problem() { say "  $*"; bad=1; }
  if [ -L "$root/SHA256SUMS" ] || [ ! -f "$root/SHA256SUMS" ]; then say "  SHA256SUMS is missing or not an ordinary file"; return 1; fi
  while IFS= read -r line || [ -n "$line" ]; do
    h=${line%%  *}; f=${line#*  }
    case $h in *[!0-9a-f]*|'') problem "malformed checksum line: $line"; continue ;; esac
    [ ${#h} -eq 64 ] && [ "$h  $f" = "$line" ] || { problem "malformed checksum line: $line"; continue; }
    case $f in /*|..|../*|*/..|*/../*) problem "unsafe path in manifest: $f"; continue ;; esac
    in_package "$f" || { problem "unexpected entry: $f"; continue; }
    case $seen in *" $f "*) problem "duplicate entry: $f"; continue ;; esac
    seen="$seen$f "
    d=$(dirname "$f")
    if [ -L "$root/$d" ] || [ -L "$root/$f" ] || { [ -e "$root/$f" ] && [ ! -f "$root/$f" ]; }; then problem "not an ordinary file: $f"
    elif [ ! -e "$root/$f" ]; then problem "missing file: $f"
    elif ! got=$(sum "$root/$f"); then problem "cannot read: $f"
    elif [ "$got" != "$h" ]; then problem "changed file: $f"; fi
  done < "$root/SHA256SUMS"
  for f in $FILES; do case $seen in *" $f "*) ;; *) problem "missing from manifest: $f" ;; esac; done
  return $bad
}
listed() { # expected hash of an installed file, used only to recognise unedited files
  ! unsafe "$PKG/SHA256SUMS" >/dev/null && [ -f "$home/$PKG/SHA256SUMS" ] || return 0
  awk -v f="$1" '$2 == f { print $1; exit }' "$home/$PKG/SHA256SUMS" 2>/dev/null || true
}

# ---- one engine for install, disable, remove and restore
# $plan holds "path<TAB>wanted state<TAB>state when the decision was made<TAB>source file".
# Nothing is replaced unless it is still in the state the decision was based on.
add() { printf '%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$4" >> "$plan"; }

make_backup() { # label version; saves only the files that will change
  require_safe "$STORE/x"
  id="$(date -u +%Y%m%dT%H%M%SZ)-$1-$$"
  bdir="$home/$STORE/$id"
  ( umask 077; mkdir -p "$home/$STORE"; mkdir "$bdir" "$bdir/files" ) || die "could not create the backup folder $bdir"
  { say "format 2"; say "action $1"; say "from $(version_here)"; say "to $2"; say "created $(date -u +%Y-%m-%dT%H:%M:%SZ)"; } > "$bdir/record"
  while IFS="$tab" read -r r want was from; do
    [ "$(state "$r")" = "$was" ] || die "$home/$r was changed just now. Nothing was changed by this command."
    [ "$was" != "$want" ] || continue
    if [ "$was" != - ]; then
      ( umask 077; mkdir -p "$bdir/files/$(dirname "$r")" )
      cp -p "$home/$r" "$bdir/files/$r" || die "backup failed for $r; nothing was changed"
      [ "$(sum "$bdir/files/$r")" = "${was%:*}" ] || die "backup of $r does not match; nothing was changed"
    fi
    say "file $was $want $r" >> "$bdir/record"
  done < "$plan"
  say "files $(grep -c '^file ' "$bdir/record")" >> "$bdir/record"
  say "verified yes" >> "$bdir/record"
  sum "$bdir/record" > "$bdir/record.sha256"
  # The backup brings its own installer: this script may be a download that goes away, or be removed itself.
  ( umask 077; cp "$self" "$bdir/install.sh" ) || die "backup of the installer failed; nothing was changed"
  back="sh '$(printf %s "$bdir" | sed "s/'/'\\\\''/g")/install.sh' restore $id"
  say "Saved the present state. If this is interrupted, go back with: $back"
}

apply() { # label version
  while IFS="$tab" read -r r want was from; do require_safe "$r"; done < "$plan"
  changed=0; todo=0
  while IFS="$tab" read -r r want was from; do [ "$(state "$r")" = "$want" ] || todo=$((todo + 1)); done < "$plan"
  [ "$todo" -gt 0 ] || return 0
  make_backup "$1" "$2"
  hint="Partly done. To go back: $back"
  while IFS="$tab" read -r r want was from; do
    [ "$was" != "$want" ] || continue
    if why=$(unsafe "$r"); then die "$why. $hint"; fi
    if [ "$want" = - ]; then
      [ "$(state "$r")" = "$was" ] || die "$home/$r was changed by someone else just now, so it was left alone. $hint"
      rm "${home:?}/${r:?}" || die "could not remove $r. $hint"
    else
      mkdir -p "$(dirname "$home/$r")" || die "could not create a folder for $r. $hint"
      tmp=$(mktemp "$(dirname "$home/$r")/.dhp.XXXXXX") || die "could not write next to $r. $hint"
      if ! cp "$from" "$tmp" || ! chmod "${want#*:}" "$tmp" || [ "$(sum "$tmp")" != "${want%:*}" ]; then die "could not write $r. $hint"; fi
      # Last look before replacing: catches a link or an edit that appeared meanwhile.
      if why=$(unsafe "$r"); then die "$why. $hint"; fi
      [ "$(state "$r")" = "$was" ] || die "$home/$r was changed by someone else just now, so it was left alone. $hint"
      mv -f "$tmp" "$home/$r" || die "could not replace $r. $hint"
      tmp=
    fi
    changed=$((changed + 1))
  done < "$plan"
  while IFS="$tab" read -r r want was from; do [ "$(state "$r")" = "$want" ] || die "$r is not as expected. $hint"; done < "$plan"
}
tidy() { # remove empty package folders only
  for d in docs rules scripts templates tests; do [ -L "$home/$PKG/$d" ] || rmdir "$home/$PKG/$d" 2>/dev/null || true; done
  [ -L "$home/$PKG" ] || rmdir "$home/$PKG" 2>/dev/null || true
}

do_install() {
  check_package "$src" || die "this package is damaged. Nothing was changed."
  version=$(cat "$src/VERSION")
  for r in $(managed); do require_safe "$r"; done
  edited=
  for r in $(managed); do
    case $r in "$RULE") f=rules/development.md ;; *) f=${r#"$PKG"/} ;; esac
    now=$(state "$r"); new=$(sum "$src/$f")
    add "$r" "$new:$(right_mode "$f")" "$now" "$src/$f"
    [ "$f" != SHA256SUMS ] || continue
    [ "$now" = - ] || [ "${now%:*}" = "$new" ] || [ "${now%:*}" = "$(listed "$f")" ] || edited="$edited $r"
  done
  apply install "$version"
  check_package "$home/$PKG" || die "installation is incomplete"
  for e in $edited; do say "You had edited $e. Your version is saved in $bdir/files/$e"; done
  say "Installed version $version, $changed file(s) changed. Release id $(sum "$home/$PKG/SHA256SUMS")"
  [ "$changed" -eq 0 ] || { say "Backup: $id"
    say "New chats use it. An open chat keeps its old copy until you type /compact, or Claude reads ~/$RULE again."
    say "To see whether Codex can review here, run in your project: sh ~/$PKG/scripts/install.sh doctor"; }
}

# ---- update: nothing downloaded is run before all of it matches the release id in the published release
fetch() { curl -q -fsSL --proto '=https' --proto-redir '=https' --connect-timeout 15 --max-time 60 -D "$work/head" -o "$2" "https://$1"; }
header() { # NAME, or ":status" for the code in the first line, which no header can be called: its value in the last answer
  [ ! -r "$work/head" ] || tr -d '\r' < "$work/head" | awk -v n="$1" '/^HTTP\// { split($0, a, " "); v = n == ":status" ? a[2] : ""; next } (i = index($0, ":")) && tolower(substr($0, 1, i - 1)) == n { v = substr($0, i + 1); gsub(/^[ \t]+|[ \t]+$/, "", v) } END { print v }'
}
no_answer() { # GitHub counts the requests of everyone behind one address, so the limit can be reached without any fault of the user
  case "$(header :status) $(header x-ratelimit-remaining)" in "403 0"|"429 0") ;; *) die "could not ask GitHub for the newest release. Nothing was changed." ;; esac
  at=$(header x-ratelimit-reset)
  case $at in ''|*[!0-9]*|0*|???????????*) at= ;; *) at=$((at + 59)); at=$(date -d "@$at" +%H:%M 2>/dev/null || date -r "$at" +%H:%M 2>/dev/null) || at= ;; esac # GNU, then BSD: a GNU -r names a file
  if [ -n "$at" ]; then at="at $at"; else at='in an hour'; fi
  die "GitHub answers only a limited number of anonymous requests per hour from one network, and they are used up. Try again $at. Nothing was changed."
}
is_version() { case $1 in *[!0-9.]*) return 1 ;; esac; printf '%s\n' "$1" | grep -Eq '^(0|[1-9][0-9]{0,3})(\.(0|[1-9][0-9]{0,3})){2}$'; }
newer() { awk -v a="$1" -v b="$2" 'BEGIN { split(a, x, "."); split(b, y, "."); for (i = 1; i <= 3; i++) if (x[i] + 0 != y[i] + 0) exit !(x[i] + 0 > y[i] + 0); exit 1 }'; }
can_update() {
  require_safe "$PKG/VERSION"; require_safe "$RULE"
  [ -f "$home/$PKG/VERSION" ] || die "the policy is not installed. Use install. Nothing was changed."
  [ -f "$home/$RULE" ] || die "the policy is off, and an update would switch it on. Run install first if you want that. Nothing was changed."
}

do_update() {
  command -v curl >/dev/null 2>&1 || die "curl is required for an update. Nothing was changed."
  can_update; old=$(version_here); is_version "$old" || die "$home/$PKG/VERSION is damaged. See docs/rollback.md. Nothing was changed."
  fetch "api.github.com/repos/$repo/releases/latest" "$work/release" || no_answer
  latest=$(sed -n 's/.*"tag_name": *"v\([^"]*\)".*/\1/p' "$work/release"); release=$(sed -n 's/.*Release id\(\\[rn]\)*`\([0-9a-f]\{64\}\)`.*/\2/p' "$work/release")
  is_version "$latest" && [ ${#release} -eq 64 ] || die "the answer from GitHub names no usable release. Nothing was changed."
  if ! newer "$latest" "$old"; then
    id=; [ "$latest" != "$old" ] || id=$release
    ( do_verify "$id" ) || die "version $old is installed and no newer one is published, but this installation is edited, incomplete or another build. See docs/rollback.md. Nothing was changed."
    say "The newest published version is $latest. There is nothing to update."; return 0
  fi
  new="$work/new"; mkdir "$new"; from="raw.githubusercontent.com/$repo/v$latest"
  fetch "$from/SHA256SUMS" "$new/SHA256SUMS" || die "could not download version $latest. Nothing was changed."
  [ "$(sum "$new/SHA256SUMS")" = "$release" ] || die "the download is not the published release $latest. Nothing was changed."
  ! grep -Evq '^[0-9a-f]{64}  [A-Za-z0-9_][A-Za-z0-9._/-]*$' "$new/SHA256SUMS" && ! grep -Fq .. "$new/SHA256SUMS" || die "release $latest lists an unsafe file name. Nothing was changed."
  while read -r h f || [ -n "$h" ]; do
    mkdir -p "$(dirname "$new/$f")"; fetch "$from/$f" "$new/$f" || die "could not download $f. Nothing was changed."
    [ "$(sum "$new/$f")" = "$h" ] || die "the downloaded $f does not match release $latest. Nothing was changed."
  done < "$new/SHA256SUMS"
  [ -f "$new/scripts/install.sh" ] && [ "$(cat "$new/VERSION")" = "$latest" ] || die "release $latest is not complete. Nothing was changed."
  can_update; [ "$(version_here)" = "$old" ] || die "the installed version changed during the download. Nothing was changed by this command."
  say "Updating from $old to $latest."
  sh "$new/scripts/install.sh" install || die "the update did not finish, for the reason above. If a command to go back is shown, run it before you try again."
}

do_verify() {
  ok=1
  for r in $(managed); do if why=$(unsafe "$r"); then say "  $why"; ok=0; fi; done
  if [ $ok -eq 1 ]; then
    if [ ! -d "$home/$PKG" ]; then say "  $home/$PKG is missing"; ok=0
    else check_package "$home/$PKG" || ok=0; fi
    for f in $FILES; do case $f in *.sh) [ ! -f "$home/$PKG/$f" ] || [ -x "$home/$PKG/$f" ] || { say "  not executable: $f"; ok=0; } ;; esac; done
    if [ ! -f "$home/$RULE" ]; then say "  the active rule is missing: the policy is off"; ok=0
    elif ! cmp -s "$home/$PKG/rules/development.md" "$home/$RULE"; then say "  the active rule differs from the package"; ok=0; fi
  fi
  [ $ok -eq 1 ] || { say "Verification failed" >&2; exit 1; }
  got=$(sum "$home/$PKG/SHA256SUMS")
  if [ -n "${1:-}" ] && [ "$1" != "$got" ]; then say "Intact, but this is release $got, not $1" >&2; exit 1; fi
  say "Verified version $(cat "$home/$PKG/VERSION"), active rule matches. Release id $got"
}

# ---- doctor: OK, FIX with what to do, or CHECK for what only you or a chat can tell. Prints names of files, never their contents.
line() { printf '%-6s %s\n' "$1" "$2"; [ "$1" != FIX ] || bad=1; }
exceptions() { # settings files -> "file<TAB>finding" for each one that matters
  node -e 'const fs = require("fs");
for (const f of process.argv.slice(1)) {
  let s; try { s = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { if (e.code !== "ENOENT" && e.code !== "ENOTDIR") console.log(f + "\tunreadable"); continue; }
  const list = s && s.sandbox && s.sandbox.excludedCommands;
  if (Array.isArray(list) && list.some((c) => String(c).includes("codex-companion.mjs"))) console.log(f + "\tlisted");
}' -- "$@" 2>/dev/null
}
mentions() { # files and folders -> the rules in them that mention a workflow; fails if one could not be read. Links are not followed.
  find "$@" -name '*.md' -type f -exec sh -c 'e=0; for f; do grep -li workflow "$f" || [ $? -eq 1 ] || e=3; done; exit $e' sh {} + 2>/dev/null
}
reach() { # folder, path below it -> 0 if it can be read, 1 if there is none, 2 if a part of it is a link, 3 if a part of it is closed or neither file nor folder. $at is that part
  at=$1; rest=$2/
  while [ -n "$rest" ]; do
    [ -d "$at" ] || return 1
    [ -x "$at" ] || return 3
    at="$at/${rest%%/*}"; rest=${rest#*/}
    [ ! -L "$at" ] || return 2
    [ -e "$at" ] || return 1
  done
  { [ -f "$at" ] || [ -d "$at" ]; } && [ -r "$at" ] || return 3 # opening a pipe would wait for ever
}
pick() { # folder, path -> succeeds if the path can be read, otherwise notes a link in $links or a closed part in $closed
  why=0; reach "$1" "$2" || why=$?
  case $why in 2) links="$links$at$nl" ;; 3) closed="$closed$at$nl" ;; esac
  [ $why -eq 0 ]
}
indent() { sed '/^$/d' | sort -u | sed 's/^/       /'; }
do_doctor() {
  bad=0; here=$(pwd -P); top=$here; docs="$home/$PKG/docs"; links=; closed=; nl='
'
  if out=$( (do_verify "") 2>&1 ); then line OK "DevHarness: $out"
  else line FIX "DevHarness is not installed completely, or is switched off. Run the install command again, or see rollback.md in the docs folder:"
    say "$out" | sed -E 's/^( *(malformed checksum line|unsafe path in manifest|unexpected entry|duplicate entry)):.*/\1 in SHA256SUMS/'; fi # not what the line holds
  node=0; v=$(node --version 2>/dev/null) || v=
  major=${v#v}; major=${major%%.*}; minor=${v#*.}; minor=${minor%%.*}
  case $major:$minor in
    :*|*:|*[!0-9:]*) line FIX "Node does not start. Install it from https://nodejs.org" ;;
    *) if [ "$major" -gt 18 ] || { [ "$major" -eq 18 ] && [ "$minor" -ge 18 ]; }; then line OK "Node: $v"; node=1
      else line FIX "Node $v is too old. The review needs 18.18 or later: https://nodejs.org"; fi ;;
  esac
  if v=$(git --version 2>/dev/null); then
    line OK "Git: $v"
    if v=$(git rev-parse --show-toplevel 2>/dev/null) && [ -n "$v" ]; then top=$v; line OK "Project: $top"
    else line CHECK "Project: $here is not in a Git worktree that Git can read. Run this in the project you work on. For a review, a folder without Git needs git init, or Claude can commit a copy of it in a temporary repository"; fi
  else line FIX "Git does not start. Install it from https://git-scm.com"; fi
  v=; for p in "$home"/.claude/plugins/cache/openai-codex/codex/*/scripts/codex-companion.mjs; do
    [ ! -f "$p" ] || { p=${p%/scripts/*}; v="$v ${p##*/}"; }
  done
  if [ -n "$v" ]; then line OK "Codex plugin: found$v"
  else line FIX "The Codex plugin is missing. In a Claude chat: /plugin marketplace add openai/codex-plugin-cc, then /plugin install codex@openai-codex"; fi
  if ! command -v codex >/dev/null 2>&1; then line FIX "The codex command is missing. Install it: npm install -g @openai/codex"
  elif out=$(codex login status 2>&1 </dev/null); then line OK "Codex: signed in"
  else case $out in
    *[Nn]"ot logged in"*) line FIX "Codex is not signed in. Run: codex login" ;;
    *) line CHECK "Codex did not say whether you are signed in. Run codex login status in Terminal: inside Claude's sandbox it fails even if you are" ;;
  esac; fi
  if [ $node -eq 1 ]; then
    set --
    for p in "$home" "$top" "$here"; do for f in settings.json settings.local.json; do
      ! pick "$p" ".claude/$f" || set -- "$@" "$at"
    done; done
    found=; [ $# -eq 0 ] || found=$(exceptions "$@") || found=
    listed=$(say "$found" | sed -n 's/	listed$//p'); unread=$(say "$found" | sed -n 's/	unreadable$//p')
    [ -z "$unread" ] || { line CHECK "These settings could not be read:"; say "$unread" | indent; }
    if [ -n "$listed" ]; then line CHECK "Sandbox: an exception for Codex is listed. Only a real review shows whether it works, see the test in $docs/sandbox-compatibility.md. Listed in:"; say "$listed" | indent
    else line CHECK "Sandbox: no exception for Codex is listed in the settings that could be read for $top. If Claude's sandbox is on there, Codex cannot start. See $docs/sandbox-compatibility.md"; fi
  fi
  set -- # an empty list would make find look through the present folder
  for p in "$home" "$top" "$here"; do for f in .claude/rules .claude/CLAUDE.md CLAUDE.md CLAUDE.local.md; do
    { [ "$p" = "$home" ] && [ "${f#.claude}" = "$f" ]; } || ! pick "$p" "$f" || set -- "$@" "$at"
  done; done
  found=; partly=0
  if [ $# -gt 0 ]; then
    found=$(mentions "$@") || partly=1
    more=$(find "$@" \( -type l -o -name '*.md' ! -type f ! -type d \) 2>/dev/null) || partly=1
    links="$links$more"; found=$(say "$found" | grep -vxF "$home/$RULE") || found=
  fi
  if [ -n "$found" ]; then line CHECK "Other rules: these mention a workflow. If one describes a whole build, review or shipping loop, it can compete with DevHarness:"; say "$found" | indent; fi
  if [ -n "$links" ]; then line CHECK "Not looked at, because these are links or no ordinary files. Look at the settings and rules behind them yourself:"; say "$links" | indent; fi
  if [ -n "$closed" ]; then line CHECK "Not looked at, because these cannot be read or are no ordinary files:"; say "$closed" | indent; fi
  if [ $partly -eq 1 ]; then line CHECK "Other rules: not all of them could be read, so this list can be incomplete"
  elif [ -z "$found$links$closed" ]; then line OK "Other rules: none in the usual places mentions a workflow"; fi
  [ $bad -eq 0 ] || { say "Do what the FIX lines say, then run this again."; return 1; }
  say "Nothing has to be fixed. CHECK marks what this command cannot decide."
}

do_disable() {
  require_safe "$RULE"; add "$RULE" - "$(state "$RULE")" ''
  apply disable "$(version_here)"
  if [ "$changed" -eq 0 ]; then say "The policy was already off."; else say "The policy is off for new sessions. Backup: $id"; fi
}

do_remove() {
  require_safe "$RULE"; add "$RULE" - "$(state "$RULE")" ''
  # The rule goes first and on its own, so a problem in the package folder cannot keep it active.
  apply remove-rule none; [ "$changed" -eq 0 ] || say "The policy is off for new sessions. Backup: $id"
  [ "$changed" -eq 0 ] || say "The package files are next. If another command to go back appears below, run that one first, then the one above."
  : > "$plan"; left=0
  for r in $(managed); do
    [ "$r" != "$RULE" ] || continue
    if why=$(unsafe "$r"); then say "Left in place: $why"; left=1; continue; fi
    now=$(state "$r"); [ "$now" != - ] || continue
    f=${r#"$PKG"/}
    if [ "$f" = SHA256SUMS ] || [ "${now%:*}" = "$(listed "$f")" ]; then add "$r" - "$now" ''
    else say "Kept your edited $home/$r"; left=1; fi
  done
  if [ -s "$plan" ]; then apply remove none; [ "$changed" -eq 0 ] || say "Package files removed. Backup: $id"; fi
  tidy
  [ $left -eq 0 ] || { say "Removal is not complete: the files named above were left." >&2; exit 1; }
  say "Removed."
}

do_restore() {
  name=${1:-}
  case $name in ''|.*|*[!A-Za-z0-9._-]*) say "Usage: sh $0 restore BACKUP   (see: sh $0 backups)" >&2; exit 2 ;; esac
  require_safe "$STORE/$name/record"; require_safe "$STORE/$name/record.sha256"
  from_dir="$home/$STORE/$name"; rec="$from_dir/record"
  [ -f "$rec" ] && [ -f "$from_dir/record.sha256" ] || die "$name is not a complete backup. Nothing was changed."
  [ "$(sum "$rec")" = "$(cat "$from_dir/record.sha256")" ] || die "the record of $name is damaged. Nothing was changed."
  format=$(sed -n 1p "$rec")
  case $format in "format 1"|"format 2") ;; *) die "$name has an unknown format. Nothing was changed." ;; esac
  [ "$(tail -n 1 "$rec")" = "verified yes" ] || die "$name is not complete. Nothing was changed."
  conflicts=0; count=0
  grep '^file ' "$rec" > "$plan.rec" || die "$name lists no files. Nothing was changed."
  while read -r _ before after r; do
    count=$((count + 1))
    if [ "$format" = "format 1" ]; then # written by 1.0.1: the mode is separate, and unknown for the new state of a changed file
      m=${r%% *}; r=${r#* }; [ "$before" != "$after" ] || [ "$before" = - ] || after="$after:$m"; [ "$before" = - ] || before="$before:$m"
    fi
    is_managed "$r" || die "$name lists a file this installer does not manage: $r. Nothing was changed."
    if [ "$before" != - ]; then
      if why=$(unsafe "$STORE/$name/files/$r"); then die "$why. Nothing was changed."; fi
      [ -f "$from_dir/files/$r" ] || die "$name is damaged: its copy of $r is missing. Nothing was changed."
      [ "$(sum "$from_dir/files/$r")" = "${before%:*}" ] || die "$name is damaged: its copy of $r does not match. Nothing was changed."
    fi
    require_safe "$r"; now=$(state "$r")
    case $after in *:*|-) same=$now ;; *) same=${now%:*} ;; esac
    if [ "$now" != "$before" ] && [ "$same" != "$after" ]; then
      conflicts=$((conflicts + 1)); say "Conflict: $home/$r was changed after this backup"
      say "  now $now, backup $before, after the change $after"
    fi
    add "$r" "$before" "$now" "$from_dir/files/$r"
  done < "$plan.rec"
  if [ "$format" = "format 1" ]; then expected=$(managed | wc -l); else expected=$(awk '$1 == "files" { print $2 }' "$rec"); fi
  [ "$count" -eq "${expected:-0}" ] || die "$name is incomplete: $count files listed. Nothing was changed."
  if [ $conflicts -gt 0 ]; then
    say "Nothing was restored, because $conflicts file(s) would lose later changes. Save your edited files elsewhere and see docs/rollback.md." >&2; exit 3
  fi
  apply restore "$(awk '$1 == "from" { print $2; exit }' "$rec")"; tidy
  if [ "$changed" -eq 0 ]; then say "Already in the state saved in $name."
  else say "Restored $changed file(s) from $name. This step can be undone too: $id"; fi
}

main() {
  src=$(cd "$(dirname "$0")/.." && pwd -P); self="$(cd "$(dirname "$0")" && pwd -P)/$(basename "$0")"
  home=$(cd "${HOME:?}" && pwd -P); [ "$home" != / ] || die "HOME must not be /"
  [ "${1:-}" != doctor ] || { do_doctor; exit; } # before anything is written
  tab=$(printf '\t'); tmp=; id=; bdir=; changed=0
  work=$(mktemp -d "${TMPDIR:-/tmp}/dhp.XXXXXX"); plan="$work/plan"; : > "$plan"
  trap '[ -z "$tmp" ] || rm -f "$tmp"; rm -f "$plan" "$plan.rec" "$work/release" "$work/head"; rm -rf "${work:?}/new"; rmdir "$work" 2>/dev/null || true' EXIT
  trap 'exit 130' INT; trap 'exit 143' TERM HUP
  case "${1:-}" in
    install) do_install ;;
    update) do_update ;;
    verify) do_verify "${2:-}" ;;
    disable) do_disable ;;
    remove) do_remove ;;
    restore) do_restore "${2:-}" ;;
    backups) ls -1 "$home/$STORE" 2>/dev/null || say "No backups yet." ;;
    *) say "Usage: sh $0 install | update | verify [release-id] | doctor | disable | remove | restore BACKUP | backups" >&2; exit 2 ;;
  esac
}
main "$@"; exit
