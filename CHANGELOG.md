# CHANGELOG

## 0.2.93-local.20261224-r2 — 独立插件定位（`magpie-provider-Zey/magpie-trae-auth`，默认分支 `feat/trae-0.2.93-local`）

- 定位：本插件是 `magpie-provider-Zey` 组织下独立维护的完整插件（独立仓库、独立分支、可独立安装）；`magpie-community/plugins` 的 `packages/trae` 0.2.93（`@magpie-community/opencode-trae-auth`，commit `01c5f3ca930c`）只作为来源记录。安装改为直接从本仓库（`github:magpie-provider-Zey/magpie-trae-auth` 或本地克隆目录），不再经过 npm 包与补丁重放。
- 文档：README 按独立插件重做——顶部居中本地 LOGO、长期有效、安装（组织仓 / 本地目录）、登录、22 条公开模型表、命名与上下文徽章规则、插件选项（环境变量）、额度说明、已知限制；NOTICE / PROVENANCE / AGENTS / docs/protocol.md / ERROR-CODES.md 去掉补丁口吻，改写成独立插件说明；`package.json` 描述更新。
- 离线补丁记录：`.code/magpie-runtime/plugin-patches/opencode-trae-auth/trae-0.2.93-to-local.patch` 保留为来源到本插件的离线重放记录，不是安装路径；manifest 条目的 note 措辞同步。
- 代码未改：`index.mjs` / `agentv3.mjs` / `opencode.mjs` / `opencode2.mjs` 与 r1 相同。公开模型表、命名、1M/K 上下文、请求别名、2xx 回显归一、credits / outlasts 规则照 r1（见下）。

## 0.2.93-local.20261224-r1 — 首版（来源 0.2.93 + Trae CN 公开模型表与回显归一）

来源：`@magpie-community/opencode-trae-auth` 0.2.93（`magpie-community/plugins` `packages/trae`，commit `01c5f3ca930c`）。`outlasts` 规则随来源（0.2.92 起，无截止时间的包不计入）；账号导入与 agent-v3 改动（图片上传、按 `task.session_id` 计费）照来源保留。

- **Trae CN 公开模型表（22 条）**：`TRAE_CN_KEEP`（每厂商 × 系列最新/旗舰，同代取上下文最大的 `-max` 双胞胎；内部代理/自动/顾问条目与上下文分档不露出）。`provider.models` 只在目录里列出的 kept 模型上出表；目录为空时保持原样。
- **命名**：公开 id 干净 slug、带版本、无厂商前缀；`api.id` 保留 raw config_name（含 `-max`）；显示名带版本/变体、无厂商前缀/括号，去标点后包含公开 id 字母数字串。
- **上下文**：≥ 1,000,000 写 `limit.context = 1,000,000` 不写 tag；< 1M 保留真实值并写 `tag = round(ctx/1000) + "K"`；未知不写。
- **请求别名**：公开 id、raw、raw + `-max`（大小写不敏感）都映回上游内部 id（有 `-max` 双胞胎时用 `-max`）。
- **回显归一**：所有 2xx（含 201/202）响应 `model` 归一为请求的公开 id——非流式 JSON、SSE 每条 `data:` 帧、收尾 usage 帧、`message.model` / `response.model`；非 2xx 原样透传。
- **测试面**：`__traeLocalTest` 导出纯函数；`tests/` 离线测试覆盖 22 条表的命名/上下文/`-max` 优先/别名/JSON 与 SSE 回显/非 2xx 不动，以及 `credits()` 的 outlasts 规则（无截止时间的包不计入、扣已用、上限 `limit - used`、单包为 0）。
- **仓库层**：`package.json`（`magpie.name` / `magpie.icon`、scripts、author、engines、repository 指向组织仓）、`assets/icon.svg`、`docs/protocol.md`、`scripts/check.mjs` / `doctor.mjs` / `probe-live.mjs`、`tests/`、`README.md`、`NOTICE.md`、`PROVENANCE.md`、`ERROR-CODES.md`、`AGENTS.md`、`registry-entry.json`、`LICENSE`；来源 README 存 `README.upstream.md`。

验证：`node --test` 全过；`node scripts/check.mjs` CHECK_OK；`node scripts/doctor.mjs` ok；magpie 从本仓库目录安装并重载后 `provider refresh trae-cn` 4/22、`quota trae-cn --json` 带 `outlasts`；3426 实发 `trae-cn/deepseek-v4.1-flash-1214` 非流式 200、流式 200。

未验证：3426 响应 `model` 由宿主写成请求串，回显归一在 3426 看不到差别，靠离线测试与插件代码证明；magpie 界面目检；agent-v3 新路径（图片上传、按 `task.session_id` 计费）未单独实发；来源项目 `bun:test` 套件未在本仓库运行；企业席位/付费套餐未全量验证。
