# CHANGELOG

## 0.2.93-local.20261224-r1 — 2026-12-24 fork 首版（上游 0.2.93 + Trae CN 公开模型表）

基线：`@magpie-community/opencode-trae-auth` 0.2.93（上游 `magpie-community/plugins` `packages/trae`，commit `01c5f3ca930c`）。outlasts 自 0.2.92 起由上游承载，本地不再有 outlasts 改动；0.2.90 的账号导入与 0.2.92/0.2.93 的 agent-v3 改动原样保留。

- **Trae CN 公开模型表（22 条）**：`TRAE_CN_KEEP`（每厂商 × 系列最新/旗舰，同代取上下文最大的 `-max` 双胞胎；内部代理/自动/顾问条目与上下文分档不露出）。`provider.models` 只在目录里列出的 kept 模型上出表；目录为空时保持原样。
- **命名**：公开 id 干净 slug、带版本、无厂商前缀；`api.id` 保留 raw config_name（含 `-max`）；显示名带版本/变体、无厂商前缀/括号，去标点后包含公开 id 字母数字串。
- **上下文**：≥ 1,000,000 写 `limit.context = 1,000,000` 不写 tag；< 1M 保留真实值并写 `tag = round(ctx/1000) + "K"`；未知不写。
- **请求别名**：公开 id、raw、raw + `-max`（大小写不敏感）都映回上游内部 id（有 `-max` 双胞胎时用 `-max`）。
- **回显归一**：所有 2xx（含 201/202）响应 `model` 归一为请求的公开 id——非流式 JSON、SSE 每条 `data:` 帧、收尾 usage 帧、`message.model` / `response.model`；非 2xx 原样透传。
- **测试面**：`__traeLocalTest` 导出纯函数；`tests/` 离线测试覆盖 22 条表的命名/上下文/`-max` 优先/别名/JSON 与 SSE 回显/非 2xx 不动，以及上游 `credits()` 的 outlasts 规则（无截止时间的包不计入、扣已用、上限 `limit - used`、单包为 0）。
- **仓库层**：`package.json`（版本 `0.2.93-local.20261224-r1`、`magpie.name` / `magpie.icon`、scripts、author、engines、repository 指向组织仓）、`assets/icon.svg`、`docs/protocol.md`、`scripts/check.mjs` / `doctor.mjs` / `probe-live.mjs`、`tests/`、`README.md`（长期化重写，顶部本地 LOGO）、`NOTICE.md`、`PROVENANCE.md`、`ERROR-CODES.md`、`AGENTS.md`、`registry-entry.json`、`LICENSE`；上游 README 存 `README.upstream.md`。

验证：`node --test` 全过；`node scripts/check.mjs` CHECK_OK；`node scripts/doctor.mjs` ok；干净 0.2.93 上重放补丁 `APPLIED_AND_VERIFIED`、两树零差异、`node --check` 0；magpie 重载后 `quota trae-cn --json` 带 `outlasts`；3426 实发 `trae-cn/deepseek-v4.1-flash-1214` 非流式 200、流式 200。

未验证：3426 响应 `model` 由宿主写成请求串，回显归一在 3426 看不到差别，靠离线测试与插件代码证明；magpie 界面目检；0.2.93 agent-v3 新路径（图片上传、按 `task.session_id` 计费）未单独实发；上游 `bun:test` 套件未在本仓库运行。
