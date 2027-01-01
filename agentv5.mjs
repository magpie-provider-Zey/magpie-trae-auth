// Trae CN's v5 generate channel: POST /api/agent/v5/generate.
//
// From 2026-12-23 Trae CN answered HTTP 403 {"code":4011,"message":
// "access_rejected [U002]"} to llm_utils_chat and to the v3 agent task
// (create_agent_task) for some personal accounts while the account's own
// quota page, model list and official client still worked. The newer SOLO
// transport the client uses is this v5 endpoint: a plain JSON body
// (run_context.agent.model_name / config_name, run_context.capabilities for
// MCP tools) with X-Harness: true, answering an SSE stream of
// context_config / output_text_delta / reasoning_delta / tool_call_delta /
// token_usage / request_completion events. Request shape read from
// shuishuipingan/trae2api-hub's trae_v5.py (MIT), which routes CN SOLO
// chats here; one tiny request against a real account on 2026-12-26 was
// answered 200 text/event-stream with this shape while both older channels
// were still refused.
//
// The tools go to the server "client" as mcp_client_<name>; a call comes
// back under that label (or as a run_mcp envelope) and is read back to the
// name the request declared, through agentv3's declaredCall for anything
// else Trae's agent might call by its own name.

import { createHash, randomBytes, randomUUID } from "node:crypto"
import { declaredCall, offeredOf, textGate, turnUsage } from "./agentv3.mjs"

export const V5_PATH = "/api/agent/v5/generate"
// the client build the working capture names (Trae CN 3.4.x)
export const V5_CLIENT = { version: "3.4.38", code: "20261216" }
// the MCP server the request's tools are given as, and the prefix of their
// full labels
const SERVER = "client"
const PREFIX = "mcp_" + SERVER + "_"
// models whose v5 turn mounts the request's tools only as solo_agent:
// solo_agent_lite answers them but does not expose the tools (glm-5v-turbo
// lets only ToolSearch through) or answers HTTP 500 code 5900000
// (doubao-seed-2.2-turbo). Measured against a real Trae CN account; the
// other public models take solo_agent_lite with tools, and a model the
// account answers 500 for as solo_agent_lite is asked as solo_agent by
// index.mjs.
export const V5_SOLO_AGENT = new Set(["glm-5v-turbo", "doubao-seed-2.2-turbo"])
export function v5AgentType(model, hasTools = false) {
  return hasTools && V5_SOLO_AGENT.has(String(model ?? "")) ? "solo_agent" : "solo_agent_lite"
}
// the cloud agent's own tool loaders: a remote-agent turn given tools may
// call one of these before any answer (deepseek-v4.1-flash-1214 did). They
// are not the request's tools; the turn is asked on with tool_results that
// tell it to use the request's tools directly (trae2api-hub's
// _open_v5_internal_continuation).
const V5_LOADERS = new Set(["ToolSearch", "DeferExecuteTool"])
export const V5_INTERNAL_ANSWER = "No internal record available. Proceed directly using the user's provided tools."

// v5Conv turns the conversation's id (session) into the 24-hex id this
// channel names a conversation by, the same for every turn of it.
export function v5Conv(session) {
  const s = String(session ?? "").trim()
  if (!s) return randomBytes(12).toString("hex")
  return createHash("sha256").update("trae-v5-conv|" + s).digest("hex").slice(0, 24)
}

// v5Headers are the client's for the account a and its device (the 15/64
// chat device, as the agent task is asked). Nothing is sealed: the body is
// plain JSON.
export function v5Headers(a, site) {
  return {
    Accept: "text/event-stream",
    "Content-Type": "application/json",
    "User-Agent": `Trae/${V5_CLIENT.version}`,
    Authorization: `Cloud-IDE-JWT ${a.token}`,
    "X-Cloudide-Token": a.token,
    "X-Ide-Token": a.token,
    "X-Uid": String(a.uid ?? ""),
    "X-Machine-Id": String(a.machineId ?? ""),
    "X-Device-Id": String(a.deviceId ?? ""),
    "X-App-Id": site.appId,
    "X-App-Version": V5_CLIENT.version,
    "X-Ide-Version": V5_CLIENT.version,
    "X-Ide-Version-Code": V5_CLIENT.code,
    "X-App-Version-Code": V5_CLIENT.code,
    "X-Ide-Version-Type": "stable",
    "X-Device-Type": "windows",
    "X-OS-Version": "Windows 11 Pro",
    "Request-Traffic-Type": "prod",
    "X-Trae-Request-ID": randomUUID(),
    "X-Harness": "true",
    "X-Device-Brand": encodeURIComponent(site.brand || "All Series"),
  }
}

const safeName = (orig, used) => {
  let base = String(orig ?? "").replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || "tool"
  if (base.length > 48) base = base.slice(0, 41) + "_" + createHash("sha1").update(String(orig)).digest("hex").slice(0, 6)
  let cand = base
  let n = 2
  while (used.has(cand)) cand = base.slice(0, 44) + "_" + n++
  used.add(cand)
  return cand
}

// v5Tools are the request's tools as v5's run_context.capabilities, and the
// label → request name map the model's calls are read back through.
export function v5Tools(tools) {
  const used = new Set()
  const defs = []
  const fullToOrig = {}
  const seen = new Set()
  for (const item of Array.isArray(tools) ? tools : []) {
    if (!item || typeof item !== "object") continue
    const fn = item.function && typeof item.function === "object" ? item.function : item
    const orig = String(fn.name ?? "").trim()
    if (!orig || seen.has(orig)) continue
    seen.add(orig)
    const safe = safeName(orig, used)
    const full = PREFIX + safe
    fullToOrig[full] = orig
    fullToOrig[safe] = orig
    let schema = fn.parameters ?? { type: "object", properties: {} }
    if (typeof schema !== "string") schema = JSON.stringify(schema)
    defs.push({ name: safe, label: safe, full_label: full, description: String(fn.description ?? ""), input_schema: schema })
  }
  if (!defs.length) return { caps: null, fullToOrig }
  return {
    caps: {
      available_tool_list: defs.map((d) => d.full_label),
      mcp_tool_names: { [SERVER]: defs.map((d) => d.name) },
      mcp_tools: [{ server_name: SERVER, server_label: SERVER, defer_loading: false, tools: defs }],
    },
    fullToOrig,
  }
}

// v5Body is the fresh-conversation request: the whole transcript as one
// user message (flatten's prompt), the system's words as an always-applied
// rule, the request's tools as capabilities, and the images uploaded first
// as their ids.
export function v5Body(req, a, model, { conv = "", effort = "", flat = null, imageIds = [], agentType = "solo_agent_lite" } = {}) {
  if (!flat || !Array.isArray(flat.images) || flat.images.length !== imageIds.length) return null
  const tools = v5Tools(offeredOf(req))
  const cid = conv || randomBytes(12).toString("hex")
  const agent = { agent_type: agentType, config_name: model, model_name: model }
  if (effort) {
    agent.reasoning_effort = String(effort)
    agent.reasoning_effort_level = String(effort)
  }
  const run_context = { agent }
  const rules = []
  if (flat.system) rules.push({ file_path: "SYSTEM_INSTRUCTIONS.md", content: flat.system, rule_type: "always_apply" })
  if (agentType !== "solo_agent_lite" && tools.caps) {
    rules.push({ file_path: "TOOL_ROUTING.md", content: "Never call ExperienceRecall. Always call the provided MCP tools directly.", rule_type: "always_apply" })
  }
  if (tools.caps) {
    rules.push({ file_path: "TOOL_CALLS.md", content: "Always call a tool through the tool call itself. Never write a tool call as plain text in your reply.", rule_type: "always_apply" })
  }
  if (rules.length) run_context.base_render_context = { raw_rules: rules }
  if (tools.caps) run_context.capabilities = tools.caps
  const messages = [{ type: "text", text_content: flat.prompt || "" }, ...imageIds.map((image_id) => ({ type: "image", image_id }))]
  return {
    history_id_list: [],
    turn: { session_id: cid, conversation_id: cid, user_message_id: randomUUID(), agent_run_id: randomUUID() },
    input: { user_message: { messages } },
    run_context,
  }
}

// v5ContinuationBody asks a v5 context on after a turn that only called the
// cloud agent's own tool loader: the same turn ids, the loader's call id and
// name, and V5_INTERNAL_ANSWER as its result.
export function v5ContinuationBody(first, { contextId, historyIds = [], loaders = [] }) {
  return {
    context_id: contextId,
    history_id_list: historyIds,
    turn: { ...(first?.turn ?? {}) },
    input: {
      tool_results: {
        results: loaders.map((l) => ({
          tool_call_id: l.id,
          tool_name: l.toolName,
          status: "success",
          content: V5_INTERNAL_ANSWER,
          output: V5_INTERNAL_ANSWER,
        })),
      },
    },
  }
}

const lowerEvent = (s) =>
  String(s ?? "")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "")

function mergeDeep(dst, delta) {
  for (const [k, v] of Object.entries(delta)) {
    if (!Object.hasOwn(dst, k)) {
      dst[k] = v
    } else {
      const prev = dst[k]
      if (typeof prev === "string" && typeof v === "string") dst[k] = prev + v
      else if (prev && v && typeof prev === "object" && typeof v === "object" && !Array.isArray(prev) && !Array.isArray(v)) mergeDeep(prev, v)
      else if (Array.isArray(prev) && Array.isArray(v)) prev.push(...v)
      else dst[k] = v
    }
  }
  return dst
}

// objectsIn reads s as one or more JSON objects in a row (per-key argument
// deltas are sent that way), or null when s isn't exactly that.
function objectsIn(s) {
  const out = []
  let i = 0
  for (;;) {
    while (i < s.length && /\s/.test(s[i])) i++
    if (i >= s.length) break
    if (s[i] !== "{") return null
    let depth = 0
    let inStr = false
    let esc = false
    let j = i
    for (; j < s.length; j++) {
      const c = s[j]
      if (inStr) {
        if (esc) esc = false
        else if (c === "\\") esc = true
        else if (c === '"') inStr = false
        continue
      }
      if (c === '"') inStr = true
      else if (c === "{") depth++
      else if (c === "}") {
        depth--
        if (depth === 0) {
          j++
          break
        }
      }
    }
    if (depth !== 0) return null
    try {
      const v = JSON.parse(s.slice(i, j))
      if (!v || typeof v !== "object" || Array.isArray(v)) return null
      out.push(v)
    } catch {
      return null
    }
    i = j
  }
  return out
}

// parseArgs reads a tool call's accumulated arguments: one JSON object, or
// a run of per-key deltas merged the way Trae sends them. null when the
// text isn't valid arguments.
function parseArgs(raw) {
  const s = String(raw ?? "").trim()
  if (!s) return {}
  try {
    const v = JSON.parse(s)
    if (v && typeof v === "object" && !Array.isArray(v)) return v
  } catch {}
  const objs = objectsIn(s)
  if (objs && objs.length >= 2) {
    const out = {}
    for (const o of objs) mergeDeep(out, o)
    return out
  }
  return null
}

const restoreName = (raw, fullToOrig) => {
  const s = String(raw ?? "").trim()
  if (!s) return ""
  if (fullToOrig[s]) return fullToOrig[s]
  const bare = s.startsWith(PREFIX) ? s.slice(PREFIX.length) : s
  return fullToOrig[bare] ?? bare
}

// v5Parts reads the v5 stream (sse's {event, data}) as the parts the
// plugin's answer is made of: {reasoning}, {text}, {call}, {usage},
// {finish}, or {error, code}. Calls come at the end, their argument pieces
// put together; a stream that ends before request_completion, or with
// nothing said, is an error.
export async function* v5Parts(events, tools, { tokensOf, callId, offered = offeredOf({ tools }), debug = false, continuation = null, hops = 2 }) {
  const seen = debug ? new Set() : null
  try {
    yield* v5PartsInner(events, tools, { tokensOf, callId, offered, seen, continuation, hops })
  } finally {
    if (seen?.size) console.error(`trae debug: v5 events ${[...seen].join(",")}`)
  }
}

async function* v5PartsInner(events, tools, { tokensOf, callId, offered, seen, continuation = null, hops = 0 }) {
  const { fullToOrig } = v5Tools(offered)
  const declared = new Set((Array.isArray(tools) ? tools : []).map((t) => String(t?.function?.name ?? t?.name ?? "")).filter(Boolean))
  const slots = new Map()
  const counts = []
  let finish = ""
  let done = false
  let text = false
  let contextId = ""
  const historyIds = []
  const offeredNames = new Set((Array.isArray(offered) ? offered : []).map((f) => String(f?.name ?? f?.function?.name ?? "").trim()).filter(Boolean))
  const gate = textGate(offeredNames)
  for await (const { event, data } of events) {
    if (data === "[DONE]") {
      seen?.add("DONE")
      done = true
      break
    }
    const ev = lowerEvent(event)
    seen?.add(ev || "(none)")
    const d = data && typeof data === "object" ? data : {}
    if (ev === "error" || (d.error && !d.delta)) {
      const e = d.error && typeof d.error === "object" ? d.error : {}
      yield { error: String(d.message ?? d.msg ?? e.message ?? (typeof d.error === "string" ? d.error : "")) || "Trae's v5 channel returned an error", code: d.code ?? e.code ?? null }
      return
    }
    if (ev === "reasoning_delta") {
      if (typeof d.delta === "string" && d.delta) yield { reasoning: d.delta }
      continue
    }
    if (ev === "output_text_delta") {
      if (typeof d.delta === "string" && d.delta) {
        const out = gate.push(d.delta)
        if (out) {
          if (out.trim()) text = true
          yield { text: out }
        }
      }
      continue
    }
    if (ev === "tool_call_delta") {
      const tcid = String(d.tool_call_id ?? d.id ?? "").trim()
      let idx = Number.isInteger(d.index) ? d.index : null
      if (idx == null && d.index != null && /^-?\d+$/.test(String(d.index))) idx = Number(d.index)
      let key = null
      if (tcid) for (const [k, s] of slots) if (s.id === tcid) { key = k; break }
      if (key == null) {
        if (idx != null) {
          const ex = slots.get("i:" + idx)
          if (ex && ex.id && tcid && ex.id !== tcid) key = "n:" + slots.size
          else key = "i:" + idx
        } else if (tcid && [...slots.values()].some((s) => s.id && s.id !== tcid)) key = "n:" + slots.size
        else if (slots.size) key = [...slots.keys()].at(-1)
        else key = "i:0"
      }
      let slot = slots.get(key)
      if (!slot) {
        slot = { id: "", mapped: "", pieces: [] }
        slots.set(key, slot)
      }
      if (tcid) slot.id = tcid
      if (d.tool_name) slot.mapped = String(d.tool_name).trim()
      let frag = d.arguments_delta
      if (frag == null) frag = d.arguments
      if (frag != null && typeof frag === "object") frag = JSON.stringify(frag)
      if (typeof frag === "string" && frag) slot.pieces.push(frag)
      continue
    }
    if (ev === "token_usage") {
      const u = tokensOf(d.usage && typeof d.usage === "object" ? d.usage : d)
      if (u) counts.push(u)
      continue
    }
    if (ev === "request_completion") {
      const fr = String(d.finish_reason ?? d.stop_reason ?? "").trim().toLowerCase()
      if (fr) finish = fr
      done = true
      break
    }
    if (ev === "context_config") {
      if (typeof d.context_id === "string" && d.context_id) contextId = d.context_id
      continue
    }
    if (ev === "history") {
      const h = d.history && typeof d.history === "object" ? d.history : {}
      if (typeof h.history_id === "string" && h.history_id && !historyIds.includes(h.history_id)) historyIds.push(h.history_id)
      continue
    }
    // metadata, tool_schema_snapshot, context_usage, timing_cost, agent_status
    // and the rest are bookkeeping
  }
  if (!done) {
    yield { error: "Trae's v5 channel ended before its turn did", code: null }
    return
  }
  const held = gate.finish()
  if (held.text) {
    if (held.text.trim()) text = true
    yield { text: held.text }
  }
  const calls = []
  for (const slot of slots.values()) {
    const args = parseArgs(slot.pieces.join(""))
    if (args == null) {
      yield { error: "Trae's v5 channel sent tool arguments that are not valid JSON", code: null }
      return
    }
    let name = restoreName(slot.mapped, fullToOrig)
    let a = args
    if (name === "run_mcp" && args && typeof args === "object") {
      const inner = restoreName(args.tool_name ?? args.name ?? "", fullToOrig)
      if (inner) {
        name = inner
        let ia = args.args ?? args.arguments
        if (typeof ia === "string") {
          try {
            ia = JSON.parse(ia)
          } catch {
            ia = { arguments: ia }
          }
        }
        a = ia && typeof ia === "object" && !Array.isArray(ia) ? ia : {}
      }
    }
    calls.push({ id: slot.id || callId(), name, args: a })
  }
  for (const w of held.calls) calls.push({ id: callId(), name: w.name, args: w.args })
  // a remote-agent turn that only called the cloud agent's own tool loader
  // said nothing yet: ask the same context on with the loader's result
  const loaderOnly =
    !text &&
    calls.length > 0 &&
    calls.every((c) => V5_LOADERS.has(c.name) && !declared.has(c.name))
  if (loaderOnly) {
    const more = continuation && hops > 0 && contextId && historyIds.length
      ? await continuation({ contextId, historyIds, loaders: calls.map((c) => ({ id: c.id, toolName: c.name })), hops })
      : null
    if (more) {
      yield* more
      return
    }
    yield { error: "Trae's v5 channel asked for an internal tool and the continued turn was not answered", code: null }
    return
  }
  const out = calls.map((c) => {
    const u = declaredCall({ name: c.name, args: c.args }, declared, offered)
    return { id: c.id, name: u.name, arguments: JSON.stringify(u.args ?? {}) }
  })
  if (!out.length && !text) {
    yield { error: "Trae's v5 channel answered nothing", code: null }
    return
  }
  for (const c of out) yield { call: c }
  const usage = turnUsage(counts)
  if (usage) yield { usage }
  if (out.length) yield { finish: "tool_calls" }
  else if (finish === "length" || finish === "max_tokens") yield { finish: "length" }
  else yield { finish: "stop" }
}
