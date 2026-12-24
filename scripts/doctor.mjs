#!/usr/bin/env node
// Offline read-only health check. Never fetches, never reads credentials.

import { readFileSync, existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"))
const mod = await import(pathToFileURL(path.join(ROOT, "index.mjs")).href)

const issues = []
const nodeMajor = Number(process.versions.node.split(".")[0])
if (nodeMajor < 22) issues.push(`Node ${process.versions.node} 低于要求（>=22）`)
if (!String(pkg.magpie?.icon ?? "").startsWith("data:image/svg+xml;base64,")) issues.push("magpie.icon 不是 svg data URI")
if (!existsSync(path.join(ROOT, "assets/icon.svg"))) issues.push("缺 assets/icon.svg")
if (!existsSync(path.join(ROOT, "README.upstream.md"))) issues.push("缺 README.upstream.md")
const index = readFileSync(path.join(ROOT, "index.mjs"), "utf8")
if (!index.includes("const outlasts = Math.max(0, Math.min(dated - lapsing, limit - used))")) issues.push("缺上游 outlasts 计算")
if (!index.includes("const TRAE_CN_KEEP = [")) issues.push("缺本地公开模型表")

let ids = []
try {
  ids = (mod.__traeLocalTest?.TRAE_CN_KEEP ?? []).map((r) => r[1])
} catch (e) {
  issues.push(`读取公开表失败：${e?.message ?? e}`)
}
if (ids.length !== 22) issues.push(`公开表条数 ${ids.length}，应为 22`)

let fallback = 0
try {
  const cfg = {}
  await (await mod.TraeCNAuthPlugin({ client: {} })).config(cfg)
  fallback = Object.keys(cfg.provider?.["trae-cn"]?.models ?? {}).length
} catch (e) {
  issues.push(`config 生成失败：${e?.message ?? e}`)
}

const result = {
  ok: issues.length === 0,
  package: pkg.name,
  version: pkg.version,
  runtime: { node: process.versions.node, platform: process.platform },
  providers: ["trae-cn", "trae-global"],
  publicTable: { count: ids.length, ids },
  fallbackModels: fallback,
  scripts: Object.keys(pkg.scripts ?? {}),
  assets: ["assets/icon.svg"],
  issues,
}
console.log(JSON.stringify(result, null, 2))
process.exit(result.ok ? 0 : 1)
