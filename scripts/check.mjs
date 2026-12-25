#!/usr/bin/env node
// Static shape check for the magpie-provider-Zey Trae plugin. Exit 0 only when every check
// passes; prints CHECK_OK at the end. Reads files only; sends no request, reads no credential.

import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8")
const exists = (rel) => existsSync(path.join(ROOT, rel))
const problems = []
const fail = (msg) => problems.push(msg)

const pkg = JSON.parse(read("package.json"))
for (const f of ["name", "version", "type", "main", "exports", "license", "engines", "magpie", "author", "scripts", "repository"]) {
  if (!pkg[f]) fail(`package.json 缺 ${f}`)
}
if (pkg.name !== "@magpie-community/opencode-trae-auth") fail(`name 被改了：${pkg.name}`)
if (!/^0\.2\.93-local\.\d{8}-r\d+$/.test(pkg.version)) fail(`version 不合规范：${pkg.version}`)
if (pkg.type !== "module") fail("type 必须是 module")
if (pkg.author !== "Zey0829") fail(`author=${pkg.author}`)
if (!pkg.repository?.url?.includes("magpie-provider-Zey/magpie-trae-auth")) fail("repository 不指向组织仓")
if (pkg.magpie?.name !== "Trae") fail(`magpie.name=${pkg.magpie?.name}`)
if (typeof pkg.magpie?.icon !== "string" || !pkg.magpie.icon.startsWith("data:image/svg+xml;base64,")) fail("magpie.icon 必须是 svg data URI")
for (const s of ["test", "check", "doctor", "probe"]) if (!pkg.scripts?.[s]) fail(`缺 scripts.${s}`)

const mustFiles = [
  "index.mjs", "agentv3.mjs", "agentv5.mjs", "opencode.mjs", "opencode2.mjs", "assets/icon.svg", "docs/protocol.md",
  "scripts/check.mjs", "scripts/doctor.mjs", "scripts/probe-live.mjs", "tests", "README.md", "README.upstream.md",
  "CHANGELOG.md", "NOTICE.md", "PROVENANCE.md", "ERROR-CODES.md", "AGENTS.md", "LICENSE", "registry-entry.json",
]
for (const f of mustFiles) {
  if (!exists(f)) fail(`仓库缺文件 ${f}`)
  const top = f.split("/")[0]
  const listed = pkg.files?.includes(f) || pkg.files?.includes(top)
  if (!listed) fail(`files 缺 ${f}`)
}

const reg = JSON.parse(read("registry-entry.json"))
if (reg.package !== pkg.name) fail("registry-entry.package 与 package.json 不一致")
if (JSON.stringify(reg.providers) !== JSON.stringify(["trae-cn", "trae-global"])) fail("registry-entry.providers 不对")
if (!reg.summary?.zh || !reg.summary?.en) fail("registry-entry 缺 summary.zh/en")

// README: local logo, timeless (no dates / no test counts), mentions the 22 public ids
const readme = read("README.md")
if (!readme.includes("assets/icon.svg")) fail("README.md 未引用 assets/icon.svg")
if (!/^<div align="center">/m.test(readme.trimStart())) fail("README.md 开头不是居中的 LOGO 区块")
const stale = [/\b20\d\d-\d\d-\d\d\b/, /测试通过/, /当前版本/]
for (const re of stale) {
  const m = readme.match(re)
  if (m) fail(`README.md 含过期文案：${m[0]}`)
}
for (const section of ["## 通道", "## 登录", "## 模型目录", "## 插件选项", "## 额度说明", "## 安装", "## 已知限制"]) {
  if (!readme.includes(section)) fail(`README.md 缺章节 ${section}`)
}
if (/官方插件加|本地补丁|基于上游/.test(readme)) fail("README.md 仍带补丁/上游口吻")
for (const doc of ["NOTICE.md", "PROVENANCE.md", "AGENTS.md", "CHANGELOG.md"]) {
  if (/基于上游|fork|本地补丁/.test(read(doc))) fail(`${doc} 仍带补丁/fork 口吻`)
}
if (!readme.includes("github:magpie-provider-Zey/magpie-trae-auth")) fail("README.md 缺组织仓安装地址")

// index.mjs markers: credits/outlasts rule + public table + echo
const index = read("index.mjs")
for (const marker of [
  "const outlasts = Math.max(0, Math.min(dated - lapsing, limit - used))",
  "lapsing, outlasts, free, live",
  "outlasts: round(c.outlasts)",
  "const TRAE_CN_KEEP = [",
  "const traeCnPublicTable = (listed)",
  "const traeEchoPublic = async",
  "const slim = traeCnPublicTable(listed)",
  "const keep = traeCnKeepOf(req.model)",
  "return await traeEchoPublic(out, publicModel)",
  "export const __traeLocalTest",
]) {
  if (!index.includes(marker)) fail(`index.mjs 缺标记 ${marker}`)
}
if (index.includes("let outlasts = 0")) fail("index.mjs 仍有旧 outlasts 算法")

// syntax check every .mjs in the repo (not node_modules / .git)
const targets = []
const walk = (dir) => {
  for (const e of readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules") continue
    const rel = dir === "." ? e.name : `${dir}/${e.name}`
    if (e.isDirectory()) walk(rel)
    else if (e.name.endsWith(".mjs")) targets.push(rel)
  }
}
walk(".")
for (const rel of targets) {
  const r = spawnSync(process.execPath, ["--check", path.join(ROOT, rel)], { encoding: "utf8" })
  if (r.status !== 0) fail(`node --check 失败：${rel}`)
}
const testFiles = readdirSync(path.join(ROOT, "tests")).filter((n) => n.endsWith(".test.mjs"))
if (testFiles.length < 3) fail(`tests 下测试文件只有 ${testFiles.length} 个`)

// module surface + pure helpers
const mod = await import(pathToFileURL(path.join(ROOT, "index.mjs")).href)
const t = mod.__traeLocalTest
if (!t || typeof t.traeCnPublicTable !== "function" || typeof t.traeEchoPublic !== "function") fail("缺 __traeLocalTest 导出")
if (typeof mod.TraeCNAuthPlugin !== "function" || typeof mod.TraeGlobalAuthPlugin !== "function") fail("缺插件导出")
if (typeof mod._internal?.credits !== "function") fail("缺 _internal.credits 导出")
if (t && t.TRAE_CN_KEEP.length !== 22) fail(`TRAE_CN_KEEP 应为 22 条，实际 ${t?.TRAE_CN_KEEP?.length}`)

const alnum = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "")
const seen = new Set()
for (const [raw, pub, name] of t.TRAE_CN_KEEP) {
  if (typeof raw !== "string" || !raw) fail(`raw 为空：${pub}`)
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(pub)) fail(`公开 id 不是干净 slug：${pub}`)
  if (/^(zai|zaicoding|doubao)_/.test(pub)) fail(`公开 id 带厂商前缀：${pub}`)
  if (!alnum(name).includes(alnum(pub))) fail(`显示名 ${name} 未含公开 id 字母数字 ${pub}`)
  if (/[()（）]/.test(name)) fail(`显示名含括号：${name}`)
  if (seen.has(pub)) fail(`公开 id 重复：${pub}`)
  seen.add(pub)
  if (!readme.includes("`" + pub + "`")) fail(`README.md 模型表缺 ${pub}`)
}

// config hook builds the built-in fallback table for both providers
const cn = await mod.TraeCNAuthPlugin({ client: {} })
const cfg = {}
await cn.config(cfg)
if (!cfg.provider?.["trae-cn"]?.models || Object.keys(cfg.provider["trae-cn"].models).length === 0) fail("trae-cn config 表为空")
const global = await mod.TraeGlobalAuthPlugin({ client: {} })
const cfg2 = {}
await global.config(cfg2)
if (!cfg2.provider?.["trae-global"]?.models) fail("trae-global config 表缺失")

for (const doc of ["CHANGELOG.md", "NOTICE.md", "PROVENANCE.md", "ERROR-CODES.md", "AGENTS.md", "docs/protocol.md"]) {
  if (!read(doc).trim()) fail(`${doc} 为空`)
}
if (read("CHANGELOG.md").includes("未验证") === false) fail("CHANGELOG.md 缺未验证段")

if (problems.length) {
  console.error(`FAIL ${problems.length} 项：`)
  for (const p of problems) console.error(`  - ${p}`)
  process.exit(1)
}
console.log("CHECK_OK")
