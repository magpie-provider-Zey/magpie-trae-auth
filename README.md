<div align="center">

<img src="assets/icon.svg" width="112" alt="Trae">

# Trae for magpie

### Trae CN（trae.cn）与 Trae Global（trae.ai）两个供应商，一个插件：Trae 自己的浏览器登录，Trae CN 带精简公开模型表、1M/K 上下文徽章和回显归一。

[![version](https://img.shields.io/badge/version-0.2.93--local-111111)](CHANGELOG.md)
[![providers](https://img.shields.io/badge/providers-2-2f81f7)](#通道)
[![models](https://img.shields.io/badge/models-22%20public%20(Trae%20CN)-6ea8fe)](#模型目录)
[![license](https://img.shields.io/badge/license-MIT-111111)](LICENSE)

<sub>非官方 · 独立分支 · 维护 <a href="https://github.com/Zey0829">Zey0829</a></sub>

</div>

---

把 [magpie](https://usemagpie.ai) 接到 Trae：**Trae CN**（provider id `trae-cn`）和 **Trae Global**（`trae-global`）。两个供应商共用 `index.mjs` 同一套实现，各用自己的账号按 Trae IDE 自己的方式登录（授权页回调 `127.0.0.1`，拿 Cloud-IDE-JWT 与 refresh token，再到 `/cloudide/api/v3/trae/oauth/ExchangeToken` 换新 JWT）；免费账号也能用。

这是 `magpie-provider-Zey` 组织维护的独立插件（独立仓库、独立分支、可独立安装），包名仍是 `@magpie-community/opencode-trae-auth` 以兼容已有配置；上游 `@magpie-community/opencode-trae-auth` 0.2.93 只作为来源记录（见 [PROVENANCE.md](PROVENANCE.md)），本仓库不跟随上游自动更新。

> 非官方插件，与 Trae / ByteDance 没有隶属或合作关系。协议随时可能变化，使用风险自负。

## 通道

| Provider id | 登录到 | 端点 |
|---|---|---|
| `trae-cn` | Trae CN（trae.cn） | `api.trae.cn`（登录、额度、签到）、`trae-api-cn.mchost.guru`（模型列表与对话 `llm_utils_chat`）、`api5-normal.mchost.guru`（结算）、`console.enterprise.trae.cn`（企业席位） |
| `trae-global` | Trae 国际版（trae.ai） | `growsg-normal.trae.ai`（登录）、`coresg-normal.trae.ai`（SG 模型）/ `coreva-normal.trae.ai`（US 模型）、`api-sg-central.trae.ai` / `api-us-east.trae.ai`（用量） |

- 对话走 IDE agent 的 `/api/agent/v3/llm_utils_chat`（Trae 自己的 SSE 事件）；Trae CN 的账号被 `llm_utils_chat` 以 4011 拒绝时，改用 agent-v3 任务 `/api/agent/v3/create_agent_task`（`agentv3.mjs`，请求体 AES-256-GCM 加密，图片先上传）；任务也被 4011 拒绝时再用 v5 generate `/api/agent/v5/generate`（`agentv5.mjs`，明文 JSON、`X-Harness: true`、工具以 MCP capabilities 挂载），成功一次后该账号 1 小时内优先走 v5。
- 这三条通道的历史都是把旧工具调用回放成文字；模型在长会话里会照着把新调用也写进正文。插件在 v3、v5 和普通对话的解析里会把这些写出来的调用（`[earlier tool call] …`、`[Assistant called tool …]`、`<tool_call>`、`<invoke name=…>` 等）认回成真正的工具调用，只认请求声明过的工具，调用之后模型自己编的文字丢弃；反引号或代码块里的示例保持原样。
- 模型列表来自账号自己的 `/api/ide/v1/batch_get_detail_param`（失败时用 `/api/ide/v1/get_detail_param`），按套餐过滤；Trae CN 3.4.x IDE 的 `builder_v3` / `builder` 列表也会问一次。
- 每日签到走 `/trae/api/v2/ug/checkin_credits/status` 与 `/claim`，只读看签到卡片；签到归属看设备，同一台机器一天只有第一个签到的账号能拿。
- 额度/积分：消费者账号读 Credits 页（`credits()`），企业席位读控制台用量。

## 登录

在供应商列表里选 **Trae CN** 或 **Trae Global**，按提示用浏览器登录 Trae 账号。登录方式和 Trae IDE 自己的授权页一致，不保存账号密码。企业账号走控制台登录；也支持从文件导入账号（`magpie accounts import`）。

## 模型目录（Trae CN 公开表，22 条）

规则：每个厂商 × 系列只留最新/旗舰、同代取上下文最大的那一档（Trae 列出 `-max` 双胞胎时用 `-max`，否则用本体）；内部代理/自动/顾问条目（`*-auto`、`*_advisor`、`search_agent_*`、`*_subagent*`、`aquila`、`sagitta`、上下文分档 350K–500K 等）不露出。

| 公开 id | 显示名 | 上游 raw（`api.id`） | 上下文 |
|---|---|---|---|
| `deepseek-v4.1-flash-1214` | DeepSeek V4.1 Flash 1214 | `deepseek-v4.1-flash-1214-max` | 1M（1,000,000） |
| `deepseek-v4-pro` | DeepSeek V4 Pro | `DeepSeek-V4-Pro-max` | 1M（1,000,000） |
| `glm-5.3` | GLM-5.3 | `glm-5.3-max` | 1M（1,000,000） |
| `glm-5.3-flash` | GLM-5.3-Flash | `glm-5.3-flash-max` | 1M（1,000,000） |
| `glm-5.3-flashx` | GLM-5.3-FlashX | `glm-5.3-flashx-max` | 1M（1,000,000） |
| `glm-5v-turbo` | GLM-5V-Turbo | `glm-5v-turbo` | 200,000（`200K`） |
| `kimi-k3` | Kimi-K3 | `kimi-k3-max` | 1M（1,000,000） |
| `kimi-k3.2-flash` | Kimi-K3.2-Flash | `kimi-k3.2-flash-max` | 1M（1,000,000） |
| `kimi-k2.7-code` | Kimi-K2.7-Code | `kimi-k2.7-code` | 200,000（`200K`） |
| `minimax-m4` | MiniMax-M4 | `minimax-m4-max` | 1M（1,000,000） |
| `minimax-m3.1-flash` | MiniMax-M3.1-Flash | `minimax-m3.1-flash-max` | 1M（1,000,000） |
| `qwen3.8-max` | Qwen3.8-Max | `qwen3.8-max-max` | 1M（1,000,000） |
| `qwen3.8-flash` | Qwen3.8-Flash | `qwen3.8-flash-max` | 1M（1,000,000） |
| `qwen-3.7-plus` | Qwen3.7-Plus | `qwen-3.7-plus-max` | 1M（1,000,000） |
| `qwen3-coder` | Qwen3-Coder-Next | `qwen3-coder` | 116,000（`116K`） |
| `doubao-seed-2.1-pro` | Doubao Seed 2.1 Pro | `Doubao-Seed-2.1-Pro-max` | 1M（1,000,000） |
| `doubao-seed-2.2-turbo` | Doubao Seed 2.2 Turbo | `doubao-seed-2.2-turbo` | 256,000（`256K`） |
| `doubao-seed-evolving` | Doubao Seed Evolving | `Doubao-Seed-Evolving-max` | 1M（1,000,000） |
| `doubao-seed-code` | Doubao Seed Code | `Doubao-Seed-Code` | 256,000（`256K`） |
| `mimo-v2.6-pro` | MiMo-V2.6-Pro | `mimo-v2.6-pro-max` | 981,504（`982K`） |
| `mimo-v2.6-flash` | MiMo-V2.6-Flash | `mimo-v2.6-flash-max` | 981,504（`982K`） |
| `step-5-preview` | Step 5 Preview | `step-5-preview-max` | 1M（1,000,000） |

### 规则

- **公开 id**：干净 slug、带版本、无厂商前缀；`api.id` 留 Trae 的 raw config_name（含 `-max`）。模型表在 `index.mjs` 的 `TRAE_CN_KEEP` 里按这个顺序列，Trae 账号目录里没列出的那一条不会出现。
- **显示名**：模型名 + 版本/变体，不带厂商前缀和括号；去标点小写后包含公开 id 的字母数字串（前端 `rawId()` 才不会把 raw id 当小字追加）。
- **上下文**：真实上下文 ≥ 1,000,000 一律写 `limit.context = 1_000_000`（前端显示 1M），不写上下文 tag；< 1,000,000 保留真实值并写 `tag = Math.round(context / 1000) + "K"`；未知不写 `limit`、不写 tag、不猜。
- **请求别名**：公开 id、raw config_name、raw `-max` id（大小写不敏感）都映到同一个上游内部 id；转发前 `req.model` 换成 raw（有 `-max` 双胞胎时用 `-max`，走插件原有的 Max 路径）。所以旧 id 和上游 id 仍可请求。
- **回显**：所有 2xx 响应（含 201/202）的 `model` 归一成请求的公开 id——非流式 JSON、SSE 每条 `data:` 帧、收尾 usage 帧；改 `message.model` / `response.model` 两处嵌套；非 2xx 原样透传。
- **版本证据**：`deepseek-v4.1-flash` 模型实验室指纹指向 1017（87.9%），`deepseek-v4.1-flash-1214` 由 raw id 自证；其余模型不加 raw id 里没有的日期。
- **Trae Global**：模型表与行为照原实现，不做精简与改名。

## 插件选项

`package.json` 的 `magpie.options` 未声明选项，GUI 里没有开关。可调项只有 magpie 进程的环境变量（改后重启 magpie 生效）：

| 环境变量 | 默认 | 说明 |
|---|---|---|
| `MAGPIE_TRAE_ASK_TRIES` | `3` | 单个请求被上游临时拒绝时的尝试次数（≥ 1） |
| `MAGPIE_TRAE_STREAM_HEAD_MS` | `300000` | 等流式首个事件的超时（毫秒；`0` 关掉） |
| `MAGPIE_TRAE_STREAM_IDLE_MS` | `120000` | 流开始后两段事件之间允许的最长静默（毫秒；`0` 关掉） |
| `MAGPIE_TRAE_DEBUG` | 空（关） | `1` 时把每次对话请求的 URL 与去内容的形状摘要写到 stderr（`app.log`）；不写请求头与令牌 |
| `TRAE_USAGE_API_HOST` | 站点默认结算 host | 覆盖结算查询 host（一般不用） |
| `MAGPIE_TRAE_SESSION_SALT` | `~/.config/magpie/trae-session-salt` | 会话盐文件路径；文件不存在时自建，坏文件会被忽略 |

## 额度说明

- 消费者账号的额度按 Credits 窗口返回：`used` / `limit` / `runsOut` / `runsOutAt`；企业席位读控制台用量。
- `outlasts` 是「最早到期那批之后仍然有效的积分」，窗口里只在 `round(outlasts) > 0` 时出现，算法 `max(0, min(dated − lapsing, limit − used))`：`dated` 是有可读截止时间、仍有余额、未到期包的剩余之和；`lapsing` 是最早到期那批的剩余；**没有截止时间的包不计入**，`runsOutAt` 也只看有截止时间的包。
- 额度用尽返回 429（Trae 业务码 4008）；同日积分页已空时错误里带 `resets_at`（下一个北京时间 0 点）。
- 每日签到按设备算：同一台机器一天只有第一个签到的账号能拿到，其余账号得到「本设备今日不可签 / 已签」（不是失败）。
- 积分过期后不会退回，凭证与账号数据只存在 magpie 自己的配置目录。

## 安装

从组织仓安装（装的是仓库默认分支 `feat/trae-0.2.93-local`）：

```sh
magpie plugin add github:magpie-provider-Zey/magpie-trae-auth
magpie plugin off github:magpie-provider-Zey/magpie-trae-auth
magpie plugin on github:magpie-provider-Zey/magpie-trae-auth
```

从本地克隆目录安装（改代码后直接生效，不经过 npm）：

```sh
git clone https://github.com/magpie-provider-Zey/magpie-trae-auth.git
magpie plugin add <克隆目录的路径>
magpie provider refresh trae-cn
```

装好后在供应商列表里选 **Trae CN** 或 **Trae Global** 登录；`magpie plugin list` 里能看到两个 provider。

## 测试

在插件根目录运行（离线，不联网、不读凭据）：

```sh
npm test         # node --test：离线测试
npm run check    # 形状 / 规则 / 文档事实检查，输出 CHECK_OK
npm run doctor   # 离线只读体检
npm run probe    # 默认 dry-run；--live 才读 3426 shim /v1/models
```

## 已知限制

- 公开表是手写的，Trae 新出模型不会自动出现在表里；上游出新版本时需要人工核对 `TRAE_CN_KEEP` 与目录是否对得上（见 [CHANGELOG.md](CHANGELOG.md)）。
- `llm_utils_chat` 对某些 Trae CN 账号恒定回 4011，此时走 agent-v3 任务；两条都被 4011 拒绝时走 v5 generate，三条路的工具调用与流式事件形状不同，极端工具参数仍可能出现上游拒绝。
- v5 generate 的 agent 类型按模型选择：默认 `solo_agent_lite`，`glm-5v-turbo`、`doubao-seed-2.2-turbo` 带工具时用 `solo_agent`，HTTP 400/500 时改 `solo_agent` 重试一次。`deepseek-v4.1-flash-1214` 与 `qwen3.8-flash` 在 v5 上不挂调用方工具（带工具时会回错误，纯文本对话可用），`qwen3-coder` 在 v5 上回 500。
- 宿主 shim 会把响应的 `model` 统一写成请求的字符串，所以回显归一在那种入口看不出差别；它由 `tests/` 的离线断言和 `index.mjs` 证明。
- 企业席位、付费套餐的模型可见性按控制台接口的形状实现，未在全部套餐上验证。
- 协议、端点与业务码可能随 Trae 客户端升级变化（完整列表见 [ERROR-CODES.md](ERROR-CODES.md) 与 [docs/protocol.md](docs/protocol.md)）。
- 正文里写出来的工具调用救回只认请求声明过的工具，且调用之后的文字会丢弃（模型通常在后面自己编结果）；不是调用就按原文放行。

## 目录结构

| 路径 | 内容 |
|---|---|
| `index.mjs` | 插件主体：钩子、登录、模型列表、对话转发、credits/outlasts、checkin、公开模型表与回显归一 |
| `agentv3.mjs` | Trae CN agent-v3 任务：请求体加密、图片上传、SSE 事件转 parts、文字伪工具调用救回 |
| `agentv5.mjs` | Trae CN v5 generate 通道：明文请求体、头部、工具 capabilities、SSE 事件与内部加载器续跑 |
| `opencode.mjs` / `opencode2.mjs` | OpenCode 1.x / 2.x 入口 |
| `assets/icon.svg` | 插件图标（与 `package.json` 的 data URI 同源） |
| `docs/protocol.md` | 端点、模型列表、错误码与 credits 规则 |
| `scripts/` | `check.mjs`、`doctor.mjs`、`probe-live.mjs` |
| `tests/` | 离线测试（公开模型表、上下文、回显、credits/outlasts 规则、v5 通道、文字伪工具调用救回） |
| `README.upstream.md` | 上游 README 原样存档 |

## 许可

MIT，见 [LICENSE](LICENSE)。来源记录见 [NOTICE.md](NOTICE.md) 与 [PROVENANCE.md](PROVENANCE.md)。
