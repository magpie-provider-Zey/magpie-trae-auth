# Trae 协议事实与插件规则

来源记录：`@magpie-community/opencode-trae-auth` 0.2.93 的 `index.mjs` / `agentv3.mjs` 注释与源码（`magpie-community/plugins` `packages/trae`，commit `01c5f3ca930c`），加上本插件（`magpie-provider-Zey/magpie-trae-auth`）自行维护的公开模型表、别名与回显规则。来源 README 原文保留在 `README.upstream.md`。

## 两个站点

| id | 网页 | 登录/账号 | 模型 | 其它 |
|---|---|---|---|---|
| `trae-cn` | `https://www.trae.cn` | `https://api.trae.cn` | `https://trae-api-cn.mchost.guru` | `api5-normal.mchost.guru`（结算）、`console.enterprise.trae.cn`（企业席位，人民币） |
| `trae-global` | `https://www.trae.ai` | `https://growsg-normal.trae.ai` | `https://coresg-normal.trae.ai`（SG）/ `https://coreva-normal.trae.ai`（US） | `api-sg-central.trae.ai` / `api-us-east.trae.ai`（用量）、`console.enterprise.trae.ai` |

- 授权页把浏览器回调到 `127.0.0.1`，带回 Cloud-IDE-JWT 与 refresh token；refresh token 在 `/cloudide/api/v3/trae/oauth/ExchangeToken` 换新 JWT。续期也会用设备绑定的 `/trae/api/v3/oauth/ExchangeToken`（P-256 DeviceProof）。
- 对话：`POST /api/agent/v3/llm_utils_chat`（SSE）；账号被 4011 拒绝时改走 `POST /api/agent/v3/create_agent_task`（`agentv3.mjs`，请求体 AES-256-GCM 加密，图片先 `uploadImage`，按 `task.session_id` 读结算 `turnBilling`）；也被 4011 拒绝时再用 `POST /api/agent/v5/generate`（`agentv5.mjs`，明文 JSON + `X-Harness: true`；工具放 `run_context.capabilities` 的 `mcp_client_*`；SSE 事件 `context_config` / `history` / `metadata` / `reasoning_delta` / `output_text_delta` / `tool_call_delta` / `token_usage` / `request_completion` / `error`）。v5 成功一次后该账号 1 小时（`V5_HOLD`）内优先走 v5；默认 `solo_agent_lite`，`glm-5v-turbo`、`doubao-seed-2.2-turbo` 带工具时用 `solo_agent`，HTTP 400/500 改 `solo_agent` 重试一次；整轮只回 `ToolSearch` / `DeferExecuteTool` 时带 `context_id`、`history_id_list`、`tool_results` 在同一会话续问（最多 2 轮）。
- 模型列表：`POST /api/ide/v1/batch_get_detail_param`（备 `/api/ide/v1/get_detail_param`），按 `onPlan` 与账号被拒记录过滤；Trae CN 3.4.x IDE 的 `builder_v3`/`builder` 也问。
- 签到：`/trae/api/v2/ug/checkin_credits/status`、`/claim`；按设备计，一天一台设备只记一个账号（9074/9095）。
- 额度：消费者账号 Credits 页 `usage`；`credits()` 汇总 `user_entitlement_pack_list`。

## Credits / outlasts

```js
const outlasts = Math.max(0, Math.min(dated - lapsing, limit - used))
```

- `dated`：有可读截止时间、仍有余额、未到期包的剩余之和。
- `lapsing`：最早到期那批的剩余；`until` 是它。
- **没有截止时间的包不计入 outlasts**（同 WorkBuddy 规则），`until` 也只看有截止时间的包。
- 窗口在 `runsOut` 旁按需附 `outlasts`（`round(c.outlasts) > 0` 才写）。
- 本插件没有 outlasts 改动，照来源 0.2.93 的规则。

## Trae CN 公开模型表

`index.mjs` 的 `TRAE_CN_KEEP` 22 条，按 `[raw config_name, 公开 id, 显示名]`；`provider.models` 只把 Trae 目录里列出（`listed[raw]` 或 `listed[raw + "-max"]`，优先 `-max`）的条目变成公开表：

- `id` = 公开 id（干净 slug、带版本、无厂商前缀）；`api.id` = 上游 raw（含 `-max`）。
- `name` = 显示名；去非字母数字小写后包含公开 id 的字母数字串。
- `limit.context`：≥ 1,000,000 写 1,000,000，不写 `tag`；< 1M 保留真实值并写 `tag = round(ctx/1000) + "K"`；未知跳过。
- 请求侧 `loader.fetch`：`traeCnKeepOf(req.model)` 认公开 id、raw、raw + `-max`（大小写不敏感），命中后 `req.model` 换成 `listedBy` 有的 `raw + "-max"` 或 `raw`，并记下 `publicModel` 供回显。
- 回显 `traeEchoPublic(response, publicModel)`：仅 2xx；`content-type` 含 `event-stream` 时逐行改写 `data:` JSON 的 `model`（`[DONE]` 不动）；含 `json` 时整包解析改写；改 `message.model` / `response.model`；删 `content-length`（JSON 改写另删 `content-encoding`）；非 2xx 原样返回。
- 纯函数经 `__traeLocalTest` 导出给离线测试；`_internal` 导出（`credits` 等）照旧。

## 错误与状态

- 401 / 1001 / 20101 / 429 等见 `ERROR-CODES.md`。
- `X-Magpie-Sign-In`：`expired`（登录被拒）、`kept`（仍有效）、`renewed`（本轮续期过）。
- 4011 长时间连续（`REFUSED_LONG` 30 分钟或首请求前空闲够长）时错误文案改为「不是短限流」并带 `Retry-After: 1800`；4008 且账号积分页同日已空时给 `resets_at` 下一个北京时间 0 点。
- v5 generate 有明确拒绝时（HTTP 4xx/5xx 或流内 `error`）直接返回它自己的错误（上游 500 记 502，带 `asked of Trae CN's v5 generate channel as <model>`），不落回 4011 的 429。
- 扁平化通道（v3 任务、v5 generate、普通对话）里模型写进正文的工具调用（`[earlier tool call] …`、`[Assistant called tool …]`、`[Assistant tool_call_id=…]`、`<tool_call>`、`<invoke name=…>`，含命名空间/DSML 前缀）由 `textGate` 扣住，回合结束若是声明过的工具且参数可读就转成真正的工具调用并丢弃其后的文字，否则按正文放行；反引号或代码块里的示例不转换。
- 错误层照来源实现；本插件只加了模型表、别名与回显。
