# Report: tooling, round 003

## Check results

Job 1, hook judges the commit only (`8b969b5`). Proof in a clean worktree of `origin/main`, with an unstaged type error in `fixtures/cvs/check-determinism.mjs` (`types.fixtures` 500 > 496 if read from the working tree):

```
=== A: commit stages only .agents/INBOX.md
 9 doc truth: docs.missing-paths 5; docs.unbacked-claims 2 PASS
10 coverage map: coverage.unlisted 0; coverage.bad-entries 0 PASS
11 secrets: secrets.hits 0 PASS
PASS 3 rows, 14 skipped        exit=0

=== B: commit stages only app/__init__.py
 6 counts: ... ts.as-casts 84 (ceiling 54; not in this commit); suppressions 27 (ceiling 24; not made worse by this commit) ... PASS
12 general core: core.client-names 0 ... PASS
PASS 8 rows, 9 skipped         exit=0

=== C: commit stages a type error in scripts/deploy-check.mjs
 2 script types (root tsconfig.json): ... types.scripts 33 > 31; types.fixtures 496 ... FAIL
FAIL 1 of 4 rows: 2           exit=1
```

Job 2, image (`81f9dab`, then `2a4abc5`): local `docker build .` on linux/amd64 exit 0, first build 1 m 36 s (pool stage 65 s), rebuild with no change 8 s (20 cached steps). Image grows by 28.3 MB (pool 22.5 MB, base CVs 5.3 MB, manifest 0.5 MB). `/srv/fixtures/pool/{carbon,silico,plain}` hold 301 + 301 + 51 files (PDFs plus manifest.json).

## Checks I shifted

None.

## What changed

- `tests/checks/health.ts`: with `--staged` the tools (tsc, ruff) run on a temporary checkout of the index (`git checkout-index`, `node_modules` and `.venv` linked, removed on exit), so the working tree is never read. A count over its ceiling fails a commit only when the commit stages a file that count covers and makes it worse (errors in its own files for tsc and ruff; more matches than HEAD for the text counts). Row 10 judges only staged files; row 12 counts names only in staged parts. CI is unchanged: every row on a clean checkout.
- `tests/checks/CLAUDE.md`: says so.
- `Dockerfile`: stages `pool-deps` (npm ci, cached on `fixtures/cvs/package*.json`) and `pool` (`node generate.mjs --only-pool`, cached on `generate.mjs` and `lib/`); skipped with a printed NOTE only if the generator has no `--only-pool`; any other error fails the build. Copies the pool to `/srv/fixtures/pool` and the tracked base CVs to `/srv/fixtures/cvs/`.
- `.dockerignore`: lets in the generator's sources, `fixtures/cvs/files/` and `manifest.json`; `node_modules`, `fixtures/pool`, `fixtures/cvs/variants` stay out.
- `.github/workflows/ci.yml`: step names say what the steps do (one name had a colon and broke the file for one push; fixed in `2a4abc5`).
- `tests/checks/scripts/test/CLAUDE.md`: CI has an API job.
- `deploy/CLAUDE.md`: the pool and how to check it on a node.

## Decisions I made

- A count over its ceiling by earlier commits does not fail a later commit that does not worsen it: otherwise one builder's push blocks all the others. CI still fails the push. Undo: drop the `own` argument of `ceil()` in `health.ts`.
- No arm64 local build: this Docker Desktop has no emulation and `tonistiivi/binfmt` cannot be pulled. The lock file lists `@napi-rs/canvas-linux-arm64-gnu`, and the Pi builds the image natively on deploy. Image is built on the Pi, so the check is the `docker exec` line below.

## Pushback

None.
