// Written tool calls: a model writing its call into the reply text instead of
// calling a tool. Covers textCallMark / textCalls / textGate and the v3Parts
// rescue in agentv3.mjs. Imports the repo's modules; no network, no credentials.
import test from "node:test"
import assert from "node:assert/strict"
import { textCallMark, textCalls, textGate, v3Parts } from "../agentv3.mjs"
import { _internal } from "../index.mjs"

const tools = [
  {
    type: "function",
    function: {
      name: "get_weather",
      description: "Get the current weather for a city",
      parameters: { type: "object", properties: { city: { type: "string" } }, required: ["city"] },
    },
  },
  { type: "function", function: { name: "mcp__server__run", description: "", parameters: { type: "object", properties: {} } } },
]
const declared = new Set(["get_weather", "mcp__server__run"])
const callIds = () => {
  let n = 0
  return () => `call_${++n}`
}
const eventsOf = async function* (list) {
  for (const e of list) yield e
}
async function v3partsOf(list) {
  const out = []
  for await (const p of v3Parts(eventsOf(list), tools, { tokensOf: _internal.tokensOf, callId: callIds() })) out.push(p)
  return out
}

test("textCallMark: finds flatten's replay shapes and tag-shaped calls, holds a partial ending", () => {
  assert.deepEqual(textCallMark("plain words"), { at: -1, tail: 0 })
  assert.equal(textCallMark('look: [earlier tool call] get_weather with arguments: {}').at, 6)
  assert.equal(textCallMark('look: [Assistant called tool get_weather (call_id=call_text_7) with arguments: {}').at, 6)
  assert.equal(textCallMark('look: [Assistant tool_call_id=call_text_7]get_weather[/Assistant tool_call_id]').at, 6)
  assert.equal(textCallMark('look: <tool_call>{"name":"get_weather"}</tool_call>').at, 6)
  assert.equal(textCallMark('look: <invoke name="get_weather">').at, 6)
  assert.equal(textCallMark("look: <minimax:tool_call>").at, 6)
  const cut = textCallMark("说明 [earlier tool ca")
  assert.equal(cut.at, -1)
  assert.equal(cut.tail, "[earlier tool ca".length)
  const cut2 = textCallMark("说明 <tool_ca")
  assert.equal(cut2.at, -1)
  assert.equal(cut2.tail, "<tool_ca".length)
})

test("textCalls: bracket json, bracket argument blocks, Hermes JSON, GLM pairs and invoke tags", () => {
  const a = textCalls('先说一句。\n[earlier tool call] get_weather with arguments: {"city":"Shanghai"}', declared)
  assert.equal(a.ok, true)
  assert.equal(a.rest, "先说一句。")
  assert.deepEqual(a.calls, [{ name: "get_weather", args: { city: "Shanghai" } }])

  const old = textCalls(
    '[Assistant called tool get_weather (call_id=call_text_48) with arguments: {"city":"Beijing"}]\n',
    declared
  )
  assert.equal(old.ok, true)
  assert.deepEqual(old.calls, [{ name: "get_weather", args: { city: "Beijing" } }])

  const blocks = textCalls(
    "[Assistant tool_call_id=call_text_7]get_weather[/Assistant tool_call_id]\n[Assistant argument city]Chengdu[/Assistant argument]",
    declared
  )
  assert.equal(blocks.ok, true)
  assert.deepEqual(blocks.calls, [{ name: "get_weather", args: { city: "Chengdu" } }])

  const hermes = textCalls('<tool_call>{"name":"get_weather","arguments":{"city":"Shenzhen"}}</tool_call>', declared)
  assert.equal(hermes.ok, true)
  assert.deepEqual(hermes.calls, [{ name: "get_weather", args: { city: "Shenzhen" } }])

  const glm = textCalls("<tool_call>get_weather<arg_key>city</arg_key><arg_value>Hangzhou</arg_value></tool_call>", declared)
  assert.equal(glm.ok, true)
  assert.deepEqual(glm.calls, [{ name: "get_weather", args: { city: "Hangzhou" } }])

  const invoke = textCalls(
    '<function_calls><invoke name="get_weather"><parameter name="city">Nanjing</parameter></invoke></function_calls>',
    declared
  )
  assert.equal(invoke.ok, true)
  assert.deepEqual(invoke.calls, [{ name: "get_weather", args: { city: "Nanjing" } }])
})

test("textCalls: client_ / mcp_client_ labels map back; undeclared names and plain prose stay text", () => {
  const mapped = textCalls(
    '[earlier tool call] mcp_client_get_weather with arguments: {"city":"Wuhan"}',
    declared
  )
  assert.equal(mapped.ok, true)
  assert.deepEqual(mapped.calls, [{ name: "get_weather", args: { city: "Wuhan" } }])

  const plainText = "没有工具调用"
  assert.deepEqual(textCalls(plainText, declared), { calls: [], rest: plainText, ok: false })

  const unknown = '前面 [earlier tool call] nope with arguments: {"x":1} 后面'
  const r = textCalls(unknown, declared)
  assert.equal(r.ok, false)
  assert.deepEqual(r.calls, [])
})

test("textGate: holds from a possible mark to the end, turns it into calls at finish, leaves prose alone", () => {
  const gate = textGate(declared)
  let sent = ""
  sent += gate.push("先看 [earl")
  sent += gate.push('ier tool call] get_weather with arguments: {"city":"Xi\'an"}')
  const fin = gate.finish()
  assert.equal(sent, "先看 ")
  assert.equal(fin.text, "")
  assert.deepEqual(fin.calls, [{ name: "get_weather", args: { city: "Xi'an" } }])

  const prose = textGate(declared)
  let out = prose.push("普通文字，[方括号] 也不是调用。")
  out += prose.push("继续。")
  const pfin = prose.finish()
  assert.equal(out + pfin.text, "普通文字，[方括号] 也不是调用。继续。")
  assert.deepEqual(pfin.calls, [])
})

test("v3Parts: a call written into the reply text is rescued as a real tool call", async () => {
  const parts = await v3partsOf([
    { event: "output", data: { content: '我先查一下。\n[earlier tool call] get_weather with arguments: {"city":"Shanghai"}' } },
    { event: "turn_completion", data: { finish_reason: "stop" } },
  ])
  assert.equal(parts.some((p) => p.error), false)
  const call = parts.find((p) => p.call)?.call
  assert.ok(call)
  assert.equal(call.name, "get_weather")
  assert.deepEqual(JSON.parse(call.arguments), { city: "Shanghai" })
  assert.equal(parts.find((p) => p.finish)?.finish, "tool_calls")
  assert.equal(parts.filter((p) => p.text).map((p) => p.text).join("").trim(), "我先查一下。")
})

test("v3Parts: text naming an undeclared tool stays plain text", async () => {
  const parts = await v3partsOf([
    { event: "output", data: { content: '前面 [earlier tool call] nope with arguments: {"x":1} 后面' } },
    { event: "turn_completion", data: { finish_reason: "stop" } },
  ])
  assert.equal(parts.some((p) => p.call), false)
  assert.equal(parts.filter((p) => p.text).map((p) => p.text).join(""), '前面 [earlier tool call] nope with arguments: {"x":1} 后面')
  assert.equal(parts.find((p) => p.finish)?.finish, "stop")
})

test("textGate: a written call inside backticks or a code fence stays text", () => {
  const inline = textGate(declared)
  let out = inline.push('示例 `[earlier tool call] get_weather with arguments: {"city":"Shanghai"}` 结束')
  const fin = inline.finish()
  assert.deepEqual(fin.calls, [])
  assert.equal(out + fin.text, '示例 `[earlier tool call] get_weather with arguments: {"city":"Shanghai"}` 结束')

  const fenced = textGate(declared)
  let out2 = fenced.push('```\n[earlier tool call] get_weather with arguments: {"city":"Shanghai"}\n```')
  const fin2 = fenced.finish()
  assert.deepEqual(fin2.calls, [])
  assert.equal(out2 + fin2.text, '```\n[earlier tool call] get_weather with arguments: {"city":"Shanghai"}\n```')
})
