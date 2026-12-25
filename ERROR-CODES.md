# 错误码规范

每条错误说清三件事：**状态码**（宿主决定换号 / 换模型 / 退避）、**code**（业务码或 Trae 原码）、**message**（人读，上游原话保留）。

## 本插件对外错误（`index.mjs` 的 `failure()` / `errorResponse()`）

| 场景 | 状态 | 头 / 说明 |
|---|---|---|
| 登录被 Trae 拒绝（401、业务码 1001；Trae Global 另有 20101；或 403 且文案像未登录） | 401 | `X-Magpie-Sign-In: expired`；文案 `<realm>'s sign-in has expired (…)；sign in again` |
| 额度/限流类业务码 4008 / 1005 / 4011、上游 429、或 403 且文案含 quota/credit/limit | 429 | `type: rate_limit_error`，原话保留；4008 且同日积分页已空时带 `resets_at`（下一北京时间 0 点）；4011 连续 30 分钟以上带 `Retry-After: 1800` 与「不是短限流」说明 |
| 模型不在当前套餐 | 403 | `the model <id> is not available to this account's plan (code <code>, plan <n>)`，并说明哪个套餐有它；该账号后续列表不再列它 |
| 请求不是 chat completions（缺 `messages`） | 400 | `only chat completions are served` |
| 其它上游 4xx/5xx | 原状态（< 400 记 502） | `<realm>: <message> (code <code>); <问过的 functions/host>` |
| 登录续期失败但刷新令牌仍在 | 401 | `X-Magpie-Sign-In: expired` 只在确有拒绝时加；续期保留旧令牌时是 `kept` |
| 企业席位控制台拒绝聊天（4245） | — | 自动改用消费者网关重问一次；不再拒绝时恢复控制台 |
| 4011 长时间拒绝（同上） | 429 | 文案说明 Trae 自家 App 同账号仍可用、重登无效（plugins#2409）；`Retry-After: 1800` |
| Trae CN v5 generate 被拒（HTTP 4xx/5xx 非流式，或流内 `error` 事件） | 上游 500 记 502，其余原状态 | `<realm>: <message> (code <code>); asked of Trae CN's v5 generate channel as <model>`；流内错误在 SSE 里是 error 块；不再落回 4011 的 429 |

## Trae 业务码速查

| code | 含义 |
|---|---|
| 1001 | 未登录 / 令牌被拒（Trae Global 还有 20101） |
| 1005 | 套餐不含该模型（带 `plan`） |
| 4001 / 4023 | 参数非法 / 请求形状不对（`wrongFunction`：换 function 重问） |
| 4008 | 额度用尽（`OUT`；积分页同日已空 → 带 `resets_at`） |
| 4011 | Trae CN 限流文案，但常是账号级长时间拒绝（`REFUSED`） |
| 4027 | 工具调用 schema 被拒 |
| 4245 | 企业控制台拒绝聊天 |
| 5900000 | Trae CN v5 generate 通用失败（`V5 request failed`）：模型在该通道不可用或该 agent 类型不接受 |
| 9074 / 9095 | 签到：本设备今日不可签 / 已签（`ineligible`，不是失败） |

## 回显与模型表

- 模型表：Trae CN 目录里不在 `TRAE_CN_KEEP` 的条目不出现在 `provider.models`；请求这些旧 id 仍是别名（若在 kept 表里）。
- 回显：2xx 响应的 `model` 一定是本次请求的公开 id；非 2xx 不改写。

## 脱敏

`index.mjs` 的错误文案不打印令牌；`docs/protocol.md` 与测试不写入真实账号、uid 或令牌。`tests/` 只用假令牌（`jwt-1` 等）。
