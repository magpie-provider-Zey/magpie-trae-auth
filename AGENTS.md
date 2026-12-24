# AGENTS.md —— 给 AI 执行者的入口

本仓库是 Trae（Trae CN + Trae Global）的独立 magpie / OpenCode 供应商插件，归 `magpie-provider-Zey` 组织维护：独立仓库（`github:magpie-provider-Zey/magpie-trae-auth`）、默认分支 `feat/trae-0.2.93-local`、可独立安装。provider id：`trae-cn`、`trae-global`。来源记录见 [NOTICE.md](NOTICE.md) 与 [PROVENANCE.md](PROVENANCE.md)，上游只作来源。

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
| `index.mjs` | 插件主体 + `TRAE_CN_KEEP` / `traeCn*` / `traeEchoPublic` / `__traeLocalTest` |
| `agentv3.mjs` | Trae CN agent-v3 任务 |
| `opencode.mjs` / `opencode2.mjs` | OpenCode 1.x / 2.x 入口 |
| `assets/icon.svg` | 图标，与 `package.json` 的 `magpie.icon` data URI 同源 |
| `docs/protocol.md` | 端点、模型表、credits/outlasts、错误 |
| `scripts/` | `check.mjs`、`doctor.mjs`、`probe-live.mjs` |
| `tests/` | 离线测试（公开表、上下文、回显、credits 规则） |
| `README.upstream.md` | 来源 README 原文（不改） |

## 不能改坏的规则

1. **不碰凭据**：测试不发真实网络请求、不读本机凭据；不写 `~/.config/magpie/**`。
2. **公开 id 与 raw 分离**：`TRAE_CN_KEEP` 是 `[raw config_name, 公开 id, 显示名]`；`api.id` 必须是 raw（含 `-max`）；公开 id 干净 slug、无厂商前缀、带版本；显示名去标点小写后含公开 id 字母数字串。没证据不改名、不猜日期。
3. **上下文与 tag**：≥ 1,000,000 写 `1_000_000`、不写 tag；< 1M 保留真实值并写 `round(ctx/1000)+"K"`；未知不写 `limit`/`tag`。
4. **别名**：公开 id、raw、raw + `-max`（大小写不敏感）都映回 raw；有 `-max` 双胞胎时用 `-max`（`listedBy` 里有才算）；`req.model` 在转发前改好。
5. **回显**：仅 2xx；`model` 归一为请求的公开 id；JSON / SSE 每条 `data:` 帧 / usage 帧 / `message.model` / `response.model`；`[DONE]` 不动；非 2xx 原样返回；改写 JSON 时删 `content-length` 与 `content-encoding`。
6. **outlasts 照来源规则**：`credits()` 里 `Math.max(0, Math.min(dated - lapsing, limit - used))`，无截止时间的包不计入；不要改回会把无截止时间包计入的旧算法。
7. **Trae Global 不动**：模型表与行为不精简、不改名；本地只看 `site.id === "trae-cn"` 的分支。账号导入与 agent-v3（图片上传、按 `task.session_id` 计费）照来源保留。
8. **安装与同步**：本机从本仓库的克隆目录安装（`magpie plugin add <仓库目录>`）；改后 `node --test`、`npm run check`、`node --check index.mjs`，再 `magpie plugin off/on` 重载，3426 实发。工作区里的离线补丁记录（`.code/magpie-runtime/plugin-patches/opencode-trae-auth/trae-0.2.93-to-local.patch` 与 `manifest.json`）只是来源到本插件的离线重放记录，不是安装路径；改 `index.mjs` 时按需同步其标记。
