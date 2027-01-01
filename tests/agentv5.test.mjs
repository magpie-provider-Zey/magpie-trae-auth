// The Trae CN v5 generate channel (agentv5.mjs): request body, headers, tool
// capabilities, SSE parts and the loader-only continuation. Imports the repo's
// modules; no network, no credentials.
import test from "node:test"
import assert from "node:assert/strict"
import { flatten } from "../agentv3.mjs"
import { _internal } from "../index.mjs"
import {
  V5_CLIENT, V5_INTERNAL_ANSWER, V5_PATH,
  v5AgentType, v5Body, v5ContinuationBody, v5Conv, v5Headers, v5Parts, v5Tools,
} from "../agentv5.mjs"

const site = { id: "trae-cn", appId: "test-app-id", brand: "Test Brand" }
const account = { token: "test-token-not-real", uid: "1234567890", deviceId: "123456789012345", machineId: "a".repeat(64) }
const tools = [
  {
    type: "function",
    function: {
      name: "get_weather",
      description: "Get the current weather for a city",
      parameters: { type: "object", properties: { city: { type: "string" } }, required: ["city"] },
    },
  },
]
const callIds = () => {
  let n = 0
  return () => `call_${++n}`
}
const eventsOf = async function* (list) {
  for (const e of list) yield e
}
async function partsOf(list, opts = {}) {
  const out = []
  for await (const p of v5Parts(eventsOf(list), opts.tools ?? tools, { tokensOf: _internal.tokensOf, callId: callIds(), ...opts })) out.push(p)
  return out
}

test("v5Conv and path: stable 24-hex from the session, random when empty", () => {
  assert.equal(V5_PATH, "/api/agent/v5/generate")
  assert.match(v5Conv("sess-1"), /^[0-9a-f]{24}$/)
  assert.equal(v5Conv("sess-1"), v5Conv("sess-1"))
  assert.notEqual(v5Conv("sess-1"), v5Conv("sess-2"))
  assert.match(v5Conv(""), /^[0-9a-f]{24}$/)
  assert.match(v5Conv(null), /^[0-9a-f]{24}$/)
})

test("v5AgentType: solo_agent_lite normally, solo_agent for the two models that mount tools only that way", () => {
  assert.equal(v5AgentType("kimi-k3.2-flash", true), "solo_agent_lite")
  assert.equal(v5AgentType("kimi-k3.2-flash", false), "solo_agent_lite")
  assert.equal(v5AgentType("glm-5v-turbo", true), "solo_agent")
  assert.equal(v5AgentType("doubao-seed-2.2-turbo", true), "solo_agent")
  assert.equal(v5AgentType("glm-5v-turbo", false), "solo_agent_lite")
  assert.equal(v5AgentType("", true), "solo_agent_lite")
})

test("v5Headers: harness flag, signed-in tokens, app id, encoded brand, request id", () => {
  const h = v5Headers(account, site)
  assert.equal(h["X-Harness"], "true")
  assert.equal(h.Authorization, `Cloud-IDE-JWT ${account.token}`)
  assert.equal(h["X-Cloudide-Token"], account.token)
  assert.equal(h["X-Ide-Token"], account.token)
  assert.equal(h["X-Uid"], account.uid)
  assert.equal(h["X-Device-Id"], account.deviceId)
  assert.equal(h["X-Machine-Id"], account.machineId)
  assert.equal(h["X-App-Id"], site.appId)
  assert.equal(h["User-Agent"], `Trae/${V5_CLIENT.version}`)
  assert.equal(h["X-App-Version"], V5_CLIENT.version)
  assert.equal(h["X-App-Version-Code"], V5_CLIENT.code)
  assert.equal(h["X-Device-Brand"], encodeURIComponent(site.brand))
  assert.equal(h["Request-Traffic-Type"], "prod")
  assert.match(h["X-Trae-Request-ID"], /^[0-9a-f-]{36}$/)
})

test("v5Tools: mcp_client_ labels, safe names, collision suffix, long-name hash, reverse map", () => {
  const { caps, fullToOrig } = v5Tools([
    ...tools,
    { type: "function", function: { name: "a/b:c d", description: "", parameters: {} } },
    { type: "function", function: { name: "a_b_c_d", description: "", parameters: {} } },
  ])
  assert.deepEqual(caps.available_tool_list, ["mcp_client_get_weather", "mcp_client_a_b_c_d", "mcp_client_a_b_c_d_2"])
  assert.deepEqual(caps.mcp_tool_names, { client: ["get_weather", "a_b_c_d", "a_b_c_d_2"] })
  assert.equal(caps.mcp_tools.length, 1)
  assert.equal(caps.mcp_tools[0].server_name, "client")
  assert.equal(caps.mcp_tools[0].defer_loading, false)
  assert.equal(caps.mcp_tools[0].tools[0].full_label, "mcp_client_get_weather")
  assert.equal(typeof caps.mcp_tools[0].tools[0].input_schema, "string")
  assert.deepEqual(JSON.parse(caps.mcp_tools[0].tools[0].input_schema), tools[0].function.parameters)
  assert.equal(fullToOrig["mcp_client_get_weather"], "get_weather")
  assert.equal(fullToOrig["get_weather"], "get_weather")
  assert.equal(fullToOrig["mcp_client_a_b_c_d_2"], "a_b_c_d")
  assert.equal(v5Tools([]).caps, null)
  assert.equal(v5Tools(null).caps, null)
  const long = "x".repeat(60)
  const lt = v5Tools([{ type: "function", function: { name: long, parameters: {} } }])
  const safe = lt.caps.mcp_tool_names.client[0]
  assert.ok(safe.length <= 48, `safe name length ${safe.length}`)
  assert.equal(lt.fullToOrig["mcp_client_" + safe], long)
})

test("v5Body: plain JSON body named by the model, solo_agent_lite by default, system as rules, tools as capabilities", () => {
  const req = { model: "kimi-k3.2-flash", tools, messages: [{ role: "system", content: "Be brief." }, { role: "user", content: "Weather in Shanghai?" }] }
  const flat = flatten(req.messages)
  const body = v5Body(req, account, "kimi-k3.2-flash", { conv: "conv-1", flat, imageIds: [] })
  assert.deepEqual(body.history_id_list, [])
  assert.equal(body.turn.session_id, "conv-1")
  assert.equal(body.turn.conversation_id, "conv-1")
  assert.match(body.turn.user_message_id, /^[0-9a-f-]{36}$/)
  assert.match(body.turn.agent_run_id, /^[0-9a-f-]{36}$/)
  assert.deepEqual(body.input.user_message.messages, [{ type: "text", text_content: flat.prompt }])
  assert.deepEqual(body.run_context.agent, { agent_type: "solo_agent_lite", config_name: "kimi-k3.2-flash", model_name: "kimi-k3.2-flash" })
  assert.equal(body.run_context.base_render_context.raw_rules.length, 2)
  assert.equal(body.run_context.base_render_context.raw_rules[0].file_path, "SYSTEM_INSTRUCTIONS.md")
  assert.equal(body.run_context.base_render_context.raw_rules[0].content, "Be brief.")
  assert.equal(body.run_context.base_render_context.raw_rules[1].file_path, "TOOL_CALLS.md")
  assert.match(body.run_context.base_render_context.raw_rules[1].content, /never write a tool call as plain text/i)
  assert.ok(body.run_context.capabilities)
  assert.ok(!JSON.stringify(body).includes("seal"), "body is plain JSON, not sealed")
})

test("v5Body: solo_agent type adds the tool routing rule; effort and images are sent; a flattened image mismatch is null", () => {
  const req = { model: "deepseek-v4.1-flash-1214", tools, reasoning_effort: "high", messages: [{ role: "user", content: "Weather?" }] }
  const flat = flatten(req.messages)
  const body = v5Body(req, account, "deepseek-v4.1-flash-1214", { conv: "conv-2", effort: "high", flat, imageIds: [], agentType: "solo_agent" })
  assert.equal(body.run_context.agent.agent_type, "solo_agent")
  assert.equal(body.run_context.agent.reasoning_effort, "high")
  assert.equal(body.run_context.agent.reasoning_effort_level, "high")
  const rules = body.run_context.base_render_context.raw_rules
  assert.ok(rules.some((r) => r.file_path === "TOOL_ROUTING.md"))
  assert.equal(v5Body(req, account, "x", { flat: { prompt: "p", system: "", images: [{ data: "x", mime: "image/png" }] }, imageIds: [] }), null)
  const withImg = v5Body(req, account, "x", { conv: "c", flat: { prompt: "p", system: "", images: [{ data: "x", mime: "image/png" }] }, imageIds: ["img-1"] })
  assert.deepEqual(withImg.input.user_message.messages.slice(1), [{ type: "image", image_id: "img-1" }])
})

test("v5Parts: reasoning, text, usage and finish from the stream's events", async () => {
  const parts = await partsOf([
    { event: "context_config", data: { context_id: "ctx_1" } },
    { event: "reasoning_delta", data: { delta: "think " } },
    { event: "output_text_delta", data: { delta: "Hel" } },
    { event: "output_text_delta", data: { delta: "lo" } },
    { event: "token_usage", data: { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12 } },
    { event: "request_completion", data: { finish_reason: "stop" } },
  ])
  assert.equal(parts.some((p) => p.error), false)
  assert.deepEqual(parts.filter((p) => p.reasoning).map((p) => p.reasoning), ["think "])
  assert.equal(parts.filter((p) => p.text).map((p) => p.text).join(""), "Hello")
  assert.equal(parts.find((p) => p.finish)?.finish, "stop")
  assert.equal(parts.find((p) => p.usage)?.usage.prompt_tokens, 10)
})

test("v5Parts: tool call pieces put together, the mcp_client_ label read back to the request's name", async () => {
  const parts = await partsOf([
    { event: "tool_call_delta", data: { index: 0, tool_call_id: "tc1", tool_name: "mcp_client_get_weather", arguments_delta: '{"city":"Sha' } },
    { event: "tool_call_delta", data: { index: 0, tool_call_id: "tc1", arguments_delta: 'nghai"}' } },
    { event: "request_completion", data: { finish_reason: "tool_calls" } },
  ])
  const call = parts.find((p) => p.call)?.call
  assert.ok(call)
  assert.equal(call.name, "get_weather")
  assert.deepEqual(JSON.parse(call.arguments), { city: "Shanghai" })
  assert.equal(parts.find((p) => p.finish)?.finish, "tool_calls")
})

test("v5Parts: per-key argument objects merge, a run_mcp envelope unwraps", async () => {
  const merged = await partsOf([
    { event: "tool_call_delta", data: { index: 0, tool_call_id: "tc1", tool_name: "mcp_client_get_weather", arguments_delta: '{"city":"Sha"}{"unit":"c"}' } },
    { event: "request_completion", data: { finish_reason: "tool_calls" } },
  ])
  assert.deepEqual(JSON.parse(merged.find((p) => p.call).call.arguments), { city: "Sha", unit: "c" })
  const env = await partsOf([
    { event: "tool_call_delta", data: { index: 0, tool_call_id: "tc2", tool_name: "run_mcp", arguments_delta: '{"server_name":"client","tool_name":"mcp_client_get_weather","args":{"city":"Beijing"}}' } },
    { event: "request_completion", data: { finish_reason: "tool_calls" } },
  ])
  const call = env.find((p) => p.call).call
  assert.equal(call.name, "get_weather")
  assert.deepEqual(JSON.parse(call.arguments), { city: "Beijing" })
})

test("v5Parts: an error event, a stream ended early, bad arguments and an empty turn each yield an error", async () => {
  const err = await partsOf([{ event: "error", data: { code: 5900000, message: "boom" } }])
  assert.deepEqual(err, [{ error: "boom", code: 5900000 }])
  const cut = await partsOf([{ event: "output_text_delta", data: { delta: "Hi" } }])
  assert.match(cut.find((p) => p.error)?.error ?? "", /ended before its turn did/)
  const bad = await partsOf([
    { event: "tool_call_delta", data: { index: 0, tool_call_id: "t1", tool_name: "mcp_client_get_weather", arguments_delta: '{"city":' } },
    { event: "request_completion", data: { finish_reason: "tool_calls" } },
  ])
  assert.match(bad.find((p) => p.error)?.error ?? "", /not valid JSON/)
  const empty = await partsOf([{ event: "request_completion", data: { finish_reason: "stop" } }])
  assert.match(empty.find((p) => p.error)?.error ?? "", /answered nothing/)
})

test("v5Parts: a turn that only called Trae's own loader is asked on and its answer read", async () => {
  let got = null
  const more = async function* () {
    yield { text: "final" }
    yield { finish: "stop" }
  }
  const parts = await partsOf(
    [
      { event: "context_config", data: { context_id: "ctx_9" } },
      { event: "history", data: { history: { history_id: "h1" } } },
      { event: "tool_call_delta", data: { index: 0, tool_call_id: "tc9", tool_name: "ToolSearch", arguments_delta: '{"tool_names":["get_weather"]}' } },
      { event: "request_completion", data: { finish_reason: "tool_calls" } },
    ],
    {
      continuation: async (arg) => {
        got = arg
        return more()
      },
      hops: 2,
    },
  )
  assert.deepEqual(got, { contextId: "ctx_9", historyIds: ["h1"], loaders: [{ id: "tc9", toolName: "ToolSearch" }], hops: 2 })
  assert.equal(parts.filter((p) => p.text).map((p) => p.text).join(""), "final")
  assert.equal(parts.find((p) => p.finish)?.finish, "stop")
  assert.equal(parts.some((p) => p.error), false)
})

test("v5Parts: loader-only with no continuation (or no rounds left) is an error, not a call to ToolSearch", async () => {
  const list = [
    { event: "context_config", data: { context_id: "ctx_9" } },
    { event: "history", data: { history: { history_id: "h1" } } },
    { event: "tool_call_delta", data: { index: 0, tool_call_id: "tc9", tool_name: "ToolSearch", arguments_delta: '{"tool_names":["get_weather"]}' } },
    { event: "request_completion", data: { finish_reason: "tool_calls" } },
  ]
  const noCont = await partsOf(list)
  assert.match(noCont.find((p) => p.error)?.error ?? "", /internal tool/)
  assert.equal(noCont.some((p) => p.call), false)
  let called = 0
  const noHops = await partsOf(list, {
    continuation: async () => {
      called++
      return null
    },
    hops: 0,
  })
  assert.equal(called, 0)
  assert.match(noHops.find((p) => p.error)?.error ?? "", /internal tool/)
})

test("v5ContinuationBody: same turn ids, context and history, the loader answered with the internal answer", () => {
  const first = { turn: { session_id: "s", conversation_id: "s", user_message_id: "u1", agent_run_id: "a1" } }
  const body = v5ContinuationBody(first, { contextId: "ctx_1", historyIds: ["h1", "h2"], loaders: [{ id: "call_1", toolName: "ToolSearch" }] })
  assert.equal(body.context_id, "ctx_1")
  assert.deepEqual(body.history_id_list, ["h1", "h2"])
  assert.deepEqual(body.turn, first.turn)
  assert.deepEqual(body.input.tool_results.results, [
    { tool_call_id: "call_1", tool_name: "ToolSearch", status: "success", content: V5_INTERNAL_ANSWER, output: V5_INTERNAL_ANSWER },
  ])
})

test("v5Parts: a tool call written into the reply text becomes a real call", async () => {
  const parts = await partsOf([
    { event: "output_text_delta", data: { delta: "查一下。\n[earlier tool call] get_weather with arguments: {\"city\":\"Shanghai\"}" } },
    { event: "request_completion", data: { finish_reason: "stop" } },
  ])
  assert.equal(parts.some((p) => p.error), false)
  const call = parts.find((p) => p.call)?.call
  assert.ok(call)
  assert.equal(call.name, "get_weather")
  assert.deepEqual(JSON.parse(call.arguments), { city: "Shanghai" })
  assert.equal(parts.find((p) => p.finish)?.finish, "tool_calls")
  assert.equal(parts.filter((p) => p.text).map((p) => p.text).join("").trim(), "查一下。")
})

test("v5Parts: a written call split across text deltas is still rescued", async () => {
  const parts = await partsOf([
    { event: "output_text_delta", data: { delta: "先看 [Assist" } },
    { event: "output_text_delta", data: { delta: "ant called tool get_weather (call_id=call_text_48) with arguments: {\"city\":\"Beijing\"}]" } },
    { event: "request_completion", data: { finish_reason: "stop" } },
  ])
  const call = parts.find((p) => p.call)?.call
  assert.ok(call)
  assert.equal(call.name, "get_weather")
  assert.deepEqual(JSON.parse(call.arguments), { city: "Beijing" })
  assert.equal(parts.find((p) => p.finish)?.finish, "tool_calls")
  assert.equal(parts.filter((p) => p.text).map((p) => p.text).join("").trim(), "先看")
})
