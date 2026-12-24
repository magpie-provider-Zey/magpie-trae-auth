# AGENTS.md —— 给 AI 执行者的入口

本仓库是 Trae（Trae CN + Trae Global）的 magpie / OpenCode 供应商插件 fork：上游 `@magpie-community/opencode-trae-auth` 0.2.93 + 本地 Trae CN 公开模型表。provider id：`trae-cn`、`trae-global`。

## 命令

```sh
npm test           # node --test：离线单元测试（tests/*.test.mjs）
npm run check      # 形状 / 规则 / 文档事实检查（输出 CHECK_OK）
npm run doctor     # 离线只读体检，输出 JSON
npm run probe      # 默认 dry-run；node scripts/probe-live.mjs --live 才读 3426 shim /v1/models
```

## 仓库布局

| 路径 | 管什么 |
|---|---|
| `index.mjs` | 插件主体（上游 0.2.93）+ 本地 `TRAE_CN_KEEP` / `traeCn*` / `traeEchoPublic` / `__traeLocalTest` |
| `agentv3.mjs` | Trae CN agent-v3 任务（上游原样） |
| `opencode.mjs` / `opencode2.mjs` | OpenCode 1.x / 2.x 入口（上游原样） |
| `assets/icon.svg` | 图标，与 `package.json` 的 `magpie.icon` data URI 同源 |
| `docs/protocol.md` | 端点、模型表、credits/outlasts、错误 |
| `scripts/` | `check.mjs`、`doctor.mjs`、`probe-live.mjs` |
| `tests/` | 离线测试（公开表、上下文、回显、上游 credits 规则） |
| `README.upstream.md` | 上游 README 原文（不改） |

## 不能改坏的规则

1. **不碰凭据**：测试不发真实网络请求、不读本机凭据；不写 `~/.config/magpie/**`。
2. **公开 id 与 raw 分离**：`TRAE_CN_KEEP` 是 `[raw config_name, 公开 id, 显示名]`；`api.id` 必须是 raw（含 `-max`）；公开 id 干净 slug、无厂商前缀、带版本；显示名去标点小写后含公开 id 字母数字串。没证据不改名、不猜日期。
3. **上下文与 tag**：≥ 1,000,000 写 `1_000_000`、不写 tag；< 1M 保留真实值并写 `round(ctx/1000)+"K"`；未知不写 `limit`/`tag`。
4. **别名**：公开 id、raw、raw + `-max`（大小写不敏感）都映回 raw；有 `-max` 双胞胎时用 `-max`（`listedBy` 里有才算）；`req.model` 在转发前改好。
5. **回显**：仅 2xx；`model` 归一为请求的公开 id；JSON / SSE 每条 `data:` 帧 / usage 帧 / `message.model` / `response.model`；`[DONE]` 不动；非 2xx 原样返回；改写 JSON 时删 `content-length` 与 `content-encoding`。
6. **outlasts 是上游的**：`credits()` 里 `Math.max(0, Math.min(dated - lapsing, limit - used))`，无截止时间的包不计入；不要改回旧本地补丁的算法（会计入无截止时间包）。
7. **上游行为不动**：0.2.90 账号导入、0.2.92/0.2.93 agent-v3 改动（图片上传、按 `task.session_id` 计费）、Trae Global 模型表照上游；本地只看 `site.id === "trae-cn"` 的分支。
8. **同步到安装目录**：改后 `node --test`、`npm run check`、`node --check index.mjs`，再 `magpie plugin off/on` 重载，3426 实发；补丁集（`.code/magpie-runtime/plugin-patches/opencode-trae-auth/`）与 `manifest.json` 同步重切。
