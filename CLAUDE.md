# DevHarness Policy: working on this repository

This repository is the package (root, `docs/`, `rules/`, `scripts/`, `templates/`, `tests/`) and its website (`site/`). The installer copies only the files listed in `FILES` in `scripts/install.sh`.

## Preparing a release

The owner requires that every release updates the documentation, the website and GitHub Releases together. A changed package file means a new version, never the same version with other contents. Everything below goes into one release commit, together with the code. If the work took several commits, join them after the last review and before the push: note the reviewed commit (`git rev-parse HEAD`), run `git reset --soft origin/main`, commit, and push only if `git diff --exit-code REVIEWED_COMMIT HEAD` finds no difference:

1. Set the version in `VERSION`, the first line of `README.md`, the first two lines of `rules/development.md`, and "the X release folder" in `docs/rollback.md`.
2. Add the entry at the top of `CHANGELOG.md`, and the same version and date with notes in English and Vietnamese at the top of `site/releases.json`. Its `changelog` value ties the notes to the entry; the build prints the right one.
3. Read `site/content/en.mjs` and `site/content/vi.mjs`, and update everything the release changes: modes, statuses, commands, limits, comparison, Q&A. Keep both languages equal in content. The build compares only structure and versions, so stale text is yours to find. Recheck the comparison against the other projects' documentation when you edit it, and update its date.
4. Update `README.md` if the introduction, installation or commands changed.
5. Regenerate the manifest last, in its present order: `awk '{print $2}' SHA256SUMS | xargs shasum -a 256 > sums.tmp && mv sums.tmp SHA256SUMS`

## Publishing a release

A version is out only when the owner has pushed it. Until then the website and GitHub still show the one before, so say so in the report instead of calling the release finished. After the owner's push to `main`, `.github/workflows/pages.yml` does the rest, in this order:

1. It repeats the checks below on Linux, including the offline suite, as it does for every branch and pull request, and stops if one fails, if a released version now has other package files or an unreleased one is damaged.
2. `.github/release.mjs` creates the GitHub Release and tag `vX.Y.Z` from the changelog entry, the Vietnamese notes and the release id. It also adds releases missing for earlier versions in the Git history, and corrects notes that differ. `install.sh update` reads the release id from these notes, so keep that form. Never create or edit a release by hand, not even as a draft: change `CHANGELOG.md` or `site/releases.json`.
3. It publishes the website and checks that both live pages show the version.

Then confirm the result: `gh run list --limit 1`, `gh release list --limit 3`, and both live pages. Without a login, GitHub answers 60 API requests per hour for the whole network, and `install.sh update` needs one of them: wait for a run with a few well-spaced requests, not a tight loop. If the repository's description or topics no longer fit, tell the owner. Versions before 1.0.7 have no LICENSE file and get no release. If one push contains an older version with workflow files that `main` has since changed or removed, GitHub refuses to let the workflow tag it. The run then stops and prints the tag commands for the owner; pushing each version on its own avoids this. To repeat a failed run, rerun the newest one: an older run stops, because main has moved on.

## Checks

- `node tests/run.mjs`: the offline suite. It copies the whole folder for many tests, so keep large files out of it. Filters such as `node tests/run.mjs F06` can run in parallel.
- `node .github/release.test.mjs`: tests the GitHub Release script without contacting GitHub. `node .github/release.mjs check` looks for changed released versions.
- `node site/test.mjs`: shows that the build stops for each kind of forgotten update.
- `node site/build.mjs`: fails if the site does not match the release, or if the pages or the style sheet name anything on another server that a browser would fetch on its own. Fonts are in `site/fonts`, with their licence. Then look at both pages in `site/dist`, on a phone width too.
