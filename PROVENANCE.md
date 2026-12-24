# Provenance

This repository is an independent fork maintained under the GitHub organization
[magpie-provider-Zey](https://github.com/magpie-provider-Zey). It does not follow upstream
updates automatically; this repository is the source of truth for the installed copy.

- Upstream origin (commit 1, branch `main`): github:magpie-community/plugins packages/trae @ 0.2.93
  (`@magpie-community/opencode-trae-auth`, npm tarball gitHead `01c5f3ca930c`, 2026-12-24; MIT)
- Local branch: `feat/trae-0.2.93-local` (commit 2): 2026-12-24, Trae CN public model table per the
  magpie plugin standards — 22 clean public ids, display names carrying the public id's
  alphanumerics, 1M/`<n>K` context rules, old raw ids kept as request aliases, 2xx JSON/SSE/usage
  echo normalized to the requested public id. `outlasts` is upstream's (0.2.92+); no local diff.
- Current package: `@magpie-community/opencode-trae-auth` 0.2.93-local.20261224-r1,
  repo `github:magpie-provider-Zey/magpie-trae-auth` (branch `feat/trae-0.2.93-local`)
- Upstream README archive: `README.upstream.md` (unchanged upstream text)
- Upstream test archive: not imported (upstream tests use `bun:test`); the offline suite under
  `tests/` covers the local helpers and the upstream credits rule (`node --test`)
- Offline test suite: `node --test` (no network, no credentials)
- Live acceptance: not run from this repository; the magpie 3426 shim `/v1/models` is checked by
  `scripts/probe-live.mjs --live`
- Patch set (against the installed npm package): `.code/magpie-runtime/plugin-patches/opencode-trae-auth/`
  in the maintainer's workspace (`trae-0.2.93-to-local.patch`, `reapply.ps1`, markers in `manifest.json`)
- Maintainer: Zey0829 (org member)
