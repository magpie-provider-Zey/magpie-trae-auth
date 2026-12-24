// 2xx echo normalization: JSON body, SSE frames (incl. usage), nested
// message/response model; non-2xx untouched; [DONE] kept; headers fixed.
import test from "node:test"
import assert from "node:assert/strict"
import { __traeLocalTest } from "../index.mjs"

const { traeEchoFields, traeEchoPublic } = __traeLocalTest

test("JSON body: model rewritten to the public id, everything else kept; content-length dropped", async () => {
  const body = JSON.stringify({ id: "x", model: "glm-5.3-max", choices: [{ index: 0, message: { role: "assistant", content: "ok" } }], usage: { total_tokens: 3 } })
  const r = await traeEchoPublic(new Response(body, { status: 200, headers: { "content-type": "application/json", "content-length": String(body.length) } }), "glm-5.3")
  assert.equal(r.status, 200)
  assert.equal(r.headers.get("content-length"), null)
  const j = await r.json()
  assert.equal(j.model, "glm-5.3")
  assert.equal(j.choices[0].message.content, "ok")
  assert.equal(j.usage.total_tokens, 3)
})

test("201 and 202 are 2xx and get rewritten too; 4xx/5xx pass through untouched", async () => {
  const r201 = await traeEchoPublic(new Response(JSON.stringify({ model: "raw" }), { status: 201, headers: { "content-type": "application/json" } }), "pub")
  assert.equal(r201.status, 201)
  assert.equal((await r201.json()).model, "pub")
  const r202 = await traeEchoPublic(new Response(JSON.stringify({ model: "raw" }), { status: 202, headers: { "content-type": "application/json" } }), "pub")
  assert.equal((await r202.json()).model, "pub")
  const body = JSON.stringify({ error: { message: "no" }, model: "raw" })
  const err = await traeEchoPublic(new Response(body, { status: 429, headers: { "content-type": "application/json" } }), "glm-5.3")
  assert.equal(err.status, 429)
  const ej = await err.json()
  assert.equal(ej.error.message, "no")
  assert.equal(ej.model, "raw")
})

test("SSE: every data frame rewritten, usage frame kept, [DONE] untouched, content kept", async () => {
  const sse = [
    'data: {"id":"x","object":"chat.completion.chunk","model":"glm-5.3-max","choices":[{"index":0,"delta":{"role":"assistant","content":""},"finish_reason":null}]}',
    '',
    'data: {"id":"x","object":"chat.completion.chunk","model":"glm-5.3-max","choices":[{"index":0,"delta":{"content":"ok"},"finish_reason":"stop"}]}',
    '',
    'data: {"id":"x","object":"chat.completion.chunk","model":"glm-5.3-max","choices":[],"usage":{"prompt_tokens":1,"completion_tokens":1,"total_tokens":2}}',
    '',
    'data: [DONE]',
    '',
    '',
  ].join("\n")
  const sr = await traeEchoPublic(new Response(sse, { status: 200, headers: { "content-type": "text/event-stream" } }), "glm-5.3")
  const text = await sr.text()
  const lines = text.split("\n").filter((l) => l.startsWith("data:"))
  assert.equal(lines.length, 4)
  assert.equal(lines[3], "data: [DONE]")
  for (const l of lines.slice(0, 3)) assert.equal(JSON.parse(l.slice(5).trim()).model, "glm-5.3")
  assert.equal(JSON.parse(lines[1].slice(5).trim()).choices[0].delta.content, "ok")
  assert.equal(JSON.parse(lines[2].slice(5).trim()).usage.total_tokens, 2)
})

test("SSE: a frame split across chunks and CRLF line endings still rewrite; non-JSON frames stay as they are", async () => {
  const enc = new TextEncoder()
  const chunk1 = enc.encode('data: {"id":"x","model":"raw","choi')
  const chunk2 = enc.encode('ces":[{"index":0,"delta":{"content":"hi"}}]}\r\n\r\ndata: not-json\r\n\r\ndata: [DONE]\r\n\r\n')
  const src = new ReadableStream({
    start(c) { c.enqueue(chunk1); c.enqueue(chunk2); c.close() },
  })
  const sr = await traeEchoPublic(new Response(src, { status: 200, headers: { "content-type": "text/event-stream" } }), "pub-id")
  const text = await sr.text()
  const data = text.split(/\r?\n/).filter((l) => l.startsWith("data:"))
  assert.equal(data.length, 3)
  assert.equal(JSON.parse(data[0].slice(5).trim()).model, "pub-id")
  assert.equal(data[1], "data: not-json")
  assert.equal(data[2], "data: [DONE]")
})

test("nested fields: message.model and response.model are rewritten; no-op leaves the value alone", () => {
  const nested = { type: "message", message: { model: "raw", content: [] } }
  assert.equal(traeEchoFields(nested, "pub"), true)
  assert.equal(nested.message.model, "pub")
  const resp = { response: { model: "raw" } }
  assert.equal(traeEchoFields(resp, "pub"), true)
  assert.equal(resp.response.model, "pub")
  assert.equal(traeEchoFields({ model: "pub" }, "pub"), false)
  assert.equal(traeEchoFields(null, "pub"), false)
})
