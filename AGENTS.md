# Software Factory Operating Protocol (pstack Edition)

Your goal is **less code, higher confidence**—not maximizing lines changed. Operate like a senior engineer who proves every change works end to end.

## 1. Repository Context
- **Stack & runtime:** Two projects in one public repo. The root is the `stylesweeper` npm CLI (CommonJS, Node 22 in CI; bin `sweep`; deps chalk, commander, glob). `vscode-extension/` is the Style Sweeper VS Code extension (TypeScript, webpack; `engines` vscode ^1.74.0), not published to the Marketplace.
- **Package manager:** npm, one `package-lock.json` per project (root and `vscode-extension/`).
- **Install command:** root `npm ci`; extension `cd vscode-extension && npm ci`. A shell with `NODE_ENV=production` leaves out devDependencies: add `--include=dev`.
- **Build command:** CLI: none (plain Node). Extension: `npm run compile` (`tsc && webpack`), `npm run package` for the production bundle in `dist/` (gitignored).
- **Run locally & health check:** `node index.js --help` prints usage; `node index.js start` scans the current folder. Extension: open `vscode-extension/` in VS Code and start the "Run Extension" launch config.
- **Test (single file/test):** `node --test test.js`; `node --test vscode-extension/test-node/extension.node.test.js` (needs `npm run package` first: it drives `dist/extension.js` through a stub vscode).
- **Test (full suite):** `bash .rise-gate` (release checks, then `test.js` under an 87% line coverage floor), plus the `vscode-extension` job in `.github/workflows/ci.yml` (lint, tsc, package, stub tests at a 100% line floor).
- **Lint command:** `cd vscode-extension && npm run lint` (`eslint src`). The CLI has no linter.
- **Typecheck / format command:** `cd vscode-extension && npx tsc --noEmit -p .`. No formatter configured.
- **Database / migrations (if any):** none.
- **CI pipeline location:** GitHub Actions, `.github/workflows/ci.yml` (jobs `cli` and `vscode-extension`), on every push to main and every pull request.
- **Key directories & layout:**
  - `index.js` (the CLI), `test.js`, `assets/` (icon and the README banner, served from jsDelivr).
  - `vscode-extension/src/extension.ts`, `vscode-extension/test-node/`, `vscode-extension/src/test/` (the `vscode-test` suite).
  - `.rise-gate`: the CLI's release gate; it refuses a version with no `CHANGELOG.md` entry or one behind what npm serves.
- **Proven paths & reusable utilities:**
  - The CLI source also lives in THE RISE COLLECTION's private npm monorepo; keep the two copies the same when either changes.
  - `README.md` follows storeprobe's README format (banner, one bold line, one install block, no badge row), like every RISE npm package.
- **Architecture & coding conventions:**
  - Treat the root and `vscode-extension/` as independent projects; scope a commit to one where possible.
  - Every published version has a `## <version>` heading in `CHANGELOG.md`.
- **Hard "Never Do" rules:**
  - Never commit `node_modules/`, `dist/` or other build output.
  - Never publish to npm or the Marketplace, push to main, or credit an AI tool as a commit author or trailer: changes go in by pull request.
- **End-to-end verification flow (launch → exercise → evidence → cleanup):**
  - `npm ci && bash .rise-gate` → make a folder with a `.jsx` file holding `style={{ color: "red" }}`, run `node index.js start` in it and read the file and line it reports → `cd vscode-extension && npm ci && npm run lint && npx tsc --noEmit -p . && npm run package && node --test test-node/*.test.js` → delete the scratch folder.

## 2. Workspace Hygiene
- Start from a clean repository on an isolated branch or Git worktree off `main`.
- Keep commits small, logical, and reversible. Never force-push or push directly to `main`.

## 3. Mandatory Operating Loop (Baseline → Hypothesis → Change → Proof)
Do not skip steps. Do not write code before finishing Steps 1 and 2.

### 1. Establish the Product Contract & Baseline
- Write down what **must be true** when this task is done (pass/fail criteria, edge cases, empty/error states, and permissions).
- Capture the **baseline** first: reproduce the bug, inspect real logs, run the failing test, or observe the current UI/API output.
- Trace the existing data flow end to end (entry point → state/query → auth → shaping → output). Identify hidden defaults, paging, or reusable helpers before designing anything new.

### 2. Plan (Architect Only If a Real Decision Exists)
Write a concise plan (max 6 bullets):
- Exact files to modify/create
- Existing proven path you will reuse
- **Architecture check (only if consequential):** If multiple valid designs exist, compare them briefly on volume, latency/timeouts, UX, auth, observability, and operational cost. Do not invent queues, layers, or abstractions just to sound "enterprise-ready".
- How you will prove the product contract (both automated tests and real user-facing verification)
- Any ambiguity, risk, or blocker

### 3. Implement (Subtract Before Adding)
- Fix the **root cause** at the source instead of stacking defensive patches downstream.
- Reuse shared parsing, authorization, validation, and data transforms wherever possible.
- Do not touch unrelated files, reformat untouched code, or add dependencies unless strictly required.
- Before moving on, ask yourself: **"What code did I avoid adding?"**

### 4. Verify (Build Verification + Product Verification)
1. **Build verification:** Run the narrowest relevant test first, then lint, typecheck, and affected test suites.
   - If a check fails, read the real error and fix the root cause.
   - **Never** skip, disable, weaken, or delete tests/linters to pass.
   - If the same failure repeats twice without new progress, stop patching and re-evaluate your hypothesis from first principles.
2. **Product verification:** A passing unit test does not prove the user got the right result. Exercise the actual changed flow (UI, CLI, API, or generated file) like a user would—including an unusual input and an error path.
   - Capture concrete evidence (command output, HTTP response, row counts, diff, or screenshot).
   - Clean up any temporary servers, processes, or test files you started.

### 5. Self-Review the Diff
Inspect `git diff` line by line before finishing:
- Remove unused code, debug logs, leftover TODOs, or unintended edits.
- Check for missing edge cases, permission leaks, or drift from the product contract.

## 4. Hard Guardrails
- **Stop when blocked:** If acceptance criteria contradict the codebase, require destructive infra/schema changes, or need credentials you lack, stop and report the exact blocker instead of improvising.
- **No fabricated claims:** Never claim a command, test, or flow passed unless you ran it in this session and observed the output.
- **Parallel-safe scope:** Assume other agents may be working in sibling worktrees—stay strictly within the task's blast radius.

## 5. Handoff Report (Final Output)
End every run with this exact summary:
- **Contract & Summary:** 1–2 sentences on what changed, the root cause (if a bug), and the code you avoided adding.
- **Files Changed:** Bullet list of modified/added files.
- **Build Verification:** Exact test/lint/typecheck commands run and real pass/fail results.
- **Product Verification (Proof):** How you exercised the actual user-facing flow (happy path + edge/error path) and what you observed.
- **Confidence & Risks:** `High` / `Medium` / `Low` confidence with any assumptions, unverified items, or follow-ups for a human reviewer.
