# Provenance

This repository is an independent plugin maintained under the GitHub organization
[magpie-provider-Zey](https://github.com/magpie-provider-Zey). It is the source of truth for
the installed copy and does not follow upstream updates automatically.

- Repository: `github:magpie-provider-Zey/magpie-trae-auth`, default branch
  `feat/trae-0.2.93-local` (`main` points at the same commit).
- Source record (not a maintained dependency): `magpie-community/plugins` `packages/trae`
  @ 0.2.93 (`@magpie-community/opencode-trae-auth`, npm tarball gitHead `01c5f3ca930c`; MIT).
  The first commit on the branch is that source as imported, before the plugin was rewritten
  for this organization.
- Current package: `@magpie-community/opencode-trae-auth` 0.2.93-local.20270101-r1
- Features maintained here: Trae CN public model table (22 clean public ids, display names
  carrying the public id's alphanumerics, 1M/`<n>K` context rules, old raw ids kept as request
  aliases), 2xx JSON/SSE/usage echo normalized to the requested public id, the Trae CN v5
  generate channel (`agentv5.mjs`, asked when `llm_utils_chat` and the agent task both answer
  4011; request and event shape derived from `shuishuipingan/trae2api-hub`'s `trae_v5.py` (MIT)
  and live probing from this repository's account), written tool-call rescue (`textCallMark` /
  `textCalls` / `textGate` in `agentv3.mjs`, wired into `v3Parts`, `v5Parts` and `index.mjs`
  `parts()`; same idea as magpie's `internal/gateway/textcalls.go`, extended to the flattened
  replay shapes `flatten()` produces), and the repository layer (package metadata,
  icon, docs, scripts, offline tests). `outlasts` follows the imported `credits()` rule (packs
  naming no end are not counted); no separate local change.
- Upstream README archive: `README.upstream.md` (unchanged source text)
- Source test archive: not imported (its tests use `bun:test`); the offline suite under
  `tests/` covers the public table, context rules, echo normalization and the credits rule
  (`node --test`)
- Offline test suite: `node --test` (no network, no credentials)
- Live acceptance: not run from this repository; the magpie 3426 shim `/v1/models` is checked by
  `scripts/probe-live.mjs --live`
- Offline patch record: `.code/magpie-runtime/plugin-patches/opencode-trae-auth/` in the
  maintainer's workspace keeps `trae-0.2.93-to-local.patch` (how the source became this
  plugin); it is a record for offline replay, not an install path. Install from this repository.
- Maintainer: Zey0829 (org member)
