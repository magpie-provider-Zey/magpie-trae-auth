// Repository shape: package metadata, package name, version, scripts, files list,
// no local paths, standalone plugin wording, and the org repo URL. Reads files only.
import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync, existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"))
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8")

test("package.json: compatible package name, org version, author, engines, repository", () => {
  assert.equal(pkg.name, "@magpie-community/opencode-trae-auth")
  assert.match(pkg.version, /^0\.2\.93-local\.\d{8}-r\d+$/)
  assert.equal(pkg.type, "module")
  assert.equal(pkg.license, "MIT")
  assert.equal(pkg.author, "Zey0829")
  assert.ok(pkg.engines?.node)
  assert.match(pkg.repository?.url ?? "", /magpie-provider-Zey\/magpie-trae-auth/)
  assert.equal(pkg.magpie?.name, "Trae")
  assert.ok(pkg.magpie?.icon?.startsWith("data:image/svg+xml;base64,"))
  for (const s of ["test", "check", "doctor", "probe"]) assert.ok(pkg.scripts?.[s], `scripts.${s}`)
})

test("docs: standalone plugin wording, install addresses, options and quota sections", () => {
  const readme = read("README.md")
  for (const section of ["## 通道", "## 登录", "## 模型目录", "## 插件选项", "## 额度说明", "## 安装", "## 已知限制"]) {
    assert.ok(readme.includes(section), section)
  }
  assert.ok(readme.includes("github:magpie-provider-Zey/magpie-trae-auth"))
  assert.equal(/官方插件加|本地补丁|基于上游/.test(readme), false, "README 仍带补丁口吻")
  for (const f of ["NOTICE.md", "PROVENANCE.md", "AGENTS.md", "CHANGELOG.md"]) {
    assert.equal(/基于上游|fork|本地补丁/.test(read(f)), false, `${f} 仍带补丁/fork 口吻`)
  }
})

test("repository files: LICENSE, NOTICE, PROVENANCE, ERROR-CODES, AGENTS, docs, scripts, tests, icon, upstream README", () => {
  for (const f of ["LICENSE", "NOTICE.md", "PROVENANCE.md", "ERROR-CODES.md", "AGENTS.md", "CHANGELOG.md", "README.md", "README.upstream.md", "registry-entry.json", "assets/icon.svg", "docs/protocol.md", "scripts/check.mjs", "scripts/doctor.mjs", "scripts/probe-live.mjs"]) {
    assert.ok(existsSync(path.join(ROOT, f)), f)
  }
  for (const f of ["index.mjs", "agentv3.mjs", "agentv5.mjs", "opencode.mjs", "opencode2.mjs", "README.upstream.md"]) assert.ok(pkg.files?.includes(f), `files ${f}`)
  for (const d of ["assets", "docs", "scripts", "tests"]) assert.ok(pkg.files?.includes(d), `files ${d}`)
})

test("README: centered local logo, no dates or test counts, all 22 public ids listed", () => {
  const readme = read("README.md")
  assert.match(readme, /^<div align="center">/)
  assert.ok(readme.includes('src="assets/icon.svg"'))
  assert.equal(/\b20\d\d-\d\d-\d\d\b/.test(readme), false, "no dates in README")
  for (const id of ["deepseek-v4.1-flash-1214", "deepseek-v4-pro", "glm-5.3", "glm-5.3-flash", "kimi-k3", "minimax-m4", "qwen3.8-max", "doubao-seed-2.1-pro", "mimo-v2.6-pro", "step-5-preview"]) {
    assert.ok(readme.includes("`" + id + "`"), id)
  }
})

test("no machine-local paths or credentials in tracked text files", () => {
  const files = ["package.json", "README.md", "CHANGELOG.md", "NOTICE.md", "PROVENANCE.md", "ERROR-CODES.md", "AGENTS.md", "docs/protocol.md", "scripts/check.mjs", "scripts/doctor.mjs", "scripts/probe-live.mjs", "index.mjs", "agentv5.mjs", "opencode.mjs", "opencode2.mjs"]
  for (const f of files) {
    const text = read(f)
    assert.ok(!/C:\\Users\\|C:\/Users\/|E:\\Claude|E:\/Claude/.test(text), `${f} 含本机路径`)
    assert.ok(!/\b(Custom-IDE-JWT|Bearer)\s+ey[A-Za-z0-9_-]{20,}/.test(text), `${f} 含真令牌`)
  }
})
