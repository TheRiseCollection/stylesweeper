# Changelog

One heading per published version, newest first. The gate refuses a version with no entry here.

## 1.1.2 (12-29-2026)
- Added: `sweep --version`.
- Added: the LICENSE file.

## 1.1.1 (12-28-2026)
- Fixed: `sweep start --fail` exits with code 2 when there is no file to check, as in the wrong folder. It used to pass.
- Fixed: `node_modules` and `dist` are skipped at any depth, not only at the top.
- Fixed: `data-style="..."` and code in comments are not reported.

## 1.1.0 (12-28-2026)
- Added: `sweep start --fail` exits with code 1 when an inline style is found or a file cannot be read, so a build can stop on it. Without the flag nothing changes.

## 1.0.11
- JSX styles are matched to their own closing brace: `style={{top: 1}}` was reported as `style={{top: 1}` (one brace short), and a style with nested braces (`style={{a: {b: 1}}}`, `` width: `${w}px` ``) was cut at the first `}`.
- A style that spans lines is found and reported on the line it starts. Before, each line was checked on its own, so it was missed.

## 1.0.10
- README in the same format as the other RISE packages: banner (loaded from jsDelivr, so `assets/social-preview.png` now ships in the package), one install block, no badge row. Shorter package description. `files` lists what is published.

## 1.0.9
- npm page: homepage is the package's therisecollection.co page (or its npm page), issues go to contact@therisecollection.co, and the repository link is gone: the source now lives in a private repo.
- `files` in package.json: the tarball holds the code and README only, no repo tooling such as .rise-gate.
- glob 14.0.8: fixes GHSA-c6wh-w8c3-cv3g, GHSA-3g3m-2fjr-6pw4 and GHSA-qxr8-q827-836c (and the minimatch advisories under it). `glob.sync` is unchanged, so nothing changes for users.

## 1.0.8
- Current npm release (CLI internals, docs and metadata).
- Earlier versions: see the git history.
