# CHANGELOG

## 0.2.93-local.20270101-r1 — 正文里写出来的工具调用救回成真调用

- 背景：在 Trae CN 的扁平化通道（v3 任务、v5 generate、普通对话的文本回放）上，模型在长会话里会把工具调用写进正文（`[earlier tool call] PowerShell with arguments: {…}`、`[Assistant called tool …]`、`[Assistant tool_call_id=…]`，以及 `<tool_call>` / `<invoke>` 一类标签），调用方只收到一大段文字，界面里满是命令与伪造结果的原文。
- `agentv3.mjs` 新增 `textCallMark` / `textCalls` / `textGate`：流式文字只在可能开始写调用的前缀处先扣住；回合结束若这段是声明过的工具且参数可读，就转成真正的工具调用（`finish: tool_calls`），调用之后模型自己编的文字丢弃；不是调用就按原文当正文放行。反引号与代码块里的示例不转换。支持扁平化回放格式、`<tool_call>`（Hermes JSON / GLM 键值对）、`<invoke name=…>`（含命名空间与 DeepSeek DSML 前缀），并识别 `client_` / `mcp_client_` 前缀。
- 接线：`v3Parts`（agent-v3 任务）、`v5Parts`（v5 generate）与 `index.mjs` 普通对话的 `parts()` 都套上同一道闸门。
- 提示：`flatten` 历史回放改为 `[earlier tool call] NAME with arguments: …` 与 `[earlier tool result of NAME]:`；`toolNote` 与 v5 的 `TOOL_CALLS.md` 规则各加一句「通过工具调用本身发起调用，不要把调用写成正文」。
- 测试：新增 `tests/textcalls.test.mjs`（7 个），`tests/agentv5.test.mjs` 补 2 个 v5 文字调用用例；用出事会话里的 75,858 字符原文离线回放，收成 29 字正文加 1 个 `PowerShell` 调用。
- 版本：`0.2.93-local.20270101-r1`。

验证：`node --test` 38 个全过；`node scripts/check.mjs` CHECK_OK；离线回放真实出事的 75,858 字符回复，`textGate` 在 37 字分块下收成 29 字正文加 1 个合法 `PowerShell` 调用。

未验证：Trae CN 账号当前 `kimi-k3.2-flash` 在 v5 回 4011（429），带工具的 3426 实发未通过；`parts()` 主对话通道与 v3 任务的救回只有离线测试覆盖，未用真实上游响应复测；代码块示例的判定按反引号计数，未覆盖 4 个及以上反引号围栏。

## 0.2.93-local.20261226-r1 — Trae CN v5 generate 通道（`llm_utils_chat` 与 agent 任务都被 4011 拒绝后的第三路）

- 背景：Trae CN 自 2026-12-21 起对部分个人账号把 `/api/agent/v3/llm_utils_chat` 与 agent 任务 `/api/agent/v3/create_agent_task` 都回 HTTP 403 `{"code":4011,"message":"access_rejected [U002]"}`（额度页与模型列表正常，重登换设备后仍一样）。
- 新通道：`agentv5.mjs` + `index.mjs` 接入 `POST /api/agent/v5/generate`（`X-Harness: true`，明文 JSON 请求体：`turn` 会话 id、`input.user_message.messages`、`run_context.agent{agent_type, config_name, model_name}`、`run_context.base_render_context.raw_rules`（系统提示）、`run_context.capabilities`（请求工具以 `mcp_client_<safe>` 挂载））。请求与事件形状参照 `shuishuipingan/trae2api-hub` 的 `trae_v5.py`（MIT）与本机实测。
- 选择顺序：4011 兜底时先试 `llm_utils_chat`、agent 任务，两者都 4011 再试 v5；v5 成功一次后该账号 `V5_HOLD`（1 小时）内优先走 v5，失败即取消优先。v5 有明确拒绝时把它自己的错误交给调用方，不再落回 4011 的 429 重试。
- agent 类型：默认 `solo_agent_lite`；`glm-5v-turbo`、`doubao-seed-2.2-turbo` 带工具时用 `solo_agent`（`v5AgentType`）；HTTP 400/500 时改 `solo_agent` 重试一次。
- 工具：`v5Tools` 把 OpenAI 工具转成 `available_tool_list` / `mcp_tool_names` / `mcp_tools`（server `client`，名字安全化与冲突后缀，>48 截断带 sha1）；回包 `mcp_client_*`、裸名或 `run_mcp` 信封都还原成请求声明的工具名；`v5Parts` 读 `reasoning_delta` / `output_text_delta` / `tool_call_delta`（含按 key 拼接的 JSON 片段合并）/ `token_usage` / `request_completion` / `error`。
- 内部加载器续跑：模型在 v5 上可能只回 `ToolSearch` / `DeferExecuteTool` 而不给正文；若整轮没有正文、只有这类加载器调用，带 `context_id`、`history_id_list` 与 `tool_results`（`No internal record available…`）在同一 v5 会话续问最多 2 轮（`v5ContinuationBody`）。
- 版本：`0.2.93-local.20261226-r1`；`package.json` 的 `files`、`scripts/check.mjs` 的必需文件、`tests/repo-shape.test.mjs` 都加入 `agentv5.mjs`。
- 测试：新增 `tests/agentv5.test.mjs`（13 个）：头部、工具映射、agent 类型选择、请求体、事件解析、参数片段合并、`run_mcp` 解包、错误分支、加载器续跑、续跑请求体。

验证：`node --test` 29 个全过；`node scripts/check.mjs` CHECK_OK；经 3426 实发 `trae-cn/kimi-k3.2-flash` 非流式 200 正文正确、流式 200（finish=stop），`trae-cn/glm-5.3`、`minimax-m4`、`deepseek-v4.1-flash-1214` 纯文本 200，`trae-cn/kimi-k3.2-flash` 带工具返回 `get_weather`（finish=tool_calls、参数合法），`deepseek-v4.1-flash-1214` 带工具在约 4 秒回明确错误（不再 38 秒 429）；直连 v5 探测 22 个公开模型中 19 个带工具可用（17 个 `solo_agent_lite` + `glm-5v-turbo`、`doubao-seed-2.2-turbo` 走 `solo_agent`）。

未验证：`glm-5v-turbo`、`doubao-seed-2.2-turbo` 未在 magpie 勾选，只直连 v5 验证、未过 3426；`qwen3-coder` 在 v5 回 500（magpie 未勾选，只直连验证）；`deepseek-v4.1-flash-1214`、`qwen3.8-flash` 带工具在 v5 上不挂调用方工具（上游只放行 `ToolSearch`），只能纯文本；图片上传走 v5（`image_id`）未实发；多轮会话续跑（`context_id` + 非空 `history_id_list`）未实发，每轮按全新会话整段重发；`reasoning_effort` 在 v5 上的实际效果未对比。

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
