# DevHarness Policy: working on this repository

This repository is the package (root, `docs/`, `rules/`, `scripts/`, `templates/`, `tests/`) and its website (`site/`). The installer copies only the files listed in `FILES` in `scripts/install.sh`.

## Every release updates the website

The owner requires it. A changed package file means a new version, never the same version with other contents. In one change:

1. Set the version in `VERSION`, the first line of `README.md`, the first line of `rules/development.md`, and "the X release folder" in `docs/rollback.md`.
2. Add the entry at the top of `CHANGELOG.md`, and the same version and date with notes in English and Vietnamese at the top of `site/releases.json`. Its `changelog` value ties the notes to the entry; the build prints the right one.
3. Read `site/content/en.mjs` and `site/content/vi.mjs`, and update everything the release changes: modes, statuses, commands, limits, comparison, Q&A. Keep both languages equal in content. The build compares only structure and versions, so stale text is yours to find. Recheck the comparison against the other projects' documentation when you edit it, and update its date.
4. Update `README.md` if the introduction, installation or commands changed.
5. Regenerate the manifest last, in its present order: `awk '{print $2}' SHA256SUMS | xargs shasum -a 256 > sums.tmp && mv sums.tmp SHA256SUMS`

The repository is private and the site is public, so the site names files of the package but never links to the repository; the build checks this. If the owner makes the repository public, change the access notes in "Get started" and the Q&A.

A push to `main` publishes the site through `.github/workflows/pages.yml`.

## Checks

- `node tests/run.mjs`: the offline suite. It copies the whole folder for many tests, so keep large files out of it. Filters such as `node tests/run.mjs F06` can run in parallel.
- `node site/test.mjs`: shows that the build stops for each kind of forgotten update.
- `node site/build.mjs`: fails if the site does not match the release. Then look at both pages in `site/dist`, on a phone width too.
