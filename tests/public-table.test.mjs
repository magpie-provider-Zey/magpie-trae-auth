// The Trae CN public model table: 22 slims, clean ids, display names, context
// rules, -max twin preference and api.id. Imports the repo's index.mjs; no network.
import test from "node:test"
import assert from "node:assert/strict"
import { TraeCNAuthPlugin, TraeGlobalAuthPlugin, __traeLocalTest, _internal } from "../index.mjs"

const { TRAE_CN_KEEP, traeCnKeepOf, traeCnLimitOf, traeCnPublicTable } = __traeLocalTest
const slug = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "")

test("keep table: 22 rows, clean public ids, display names cover the id, no vendor prefix or parentheses", () => {
  assert.equal(TRAE_CN_KEEP.length, 22)
  const seen = new Set()
  for (const [raw, pub, name] of TRAE_CN_KEEP) {
    assert.ok(typeof raw === "string" && raw.length > 0, `raw ${raw}`)
    assert.match(pub, /^[a-z0-9][a-z0-9._-]*$/, `public id clean slug: ${pub}`)
    assert.ok(!/^(zai|zaicoding|doubao)_/.test(pub), `no vendor prefix: ${pub}`)
    assert.ok(slug(name).includes(slug(pub)), `display name covers id: ${name} -> ${pub}`)
    assert.ok(!/[()（）]/.test(name), `no parentheses in display name: ${name}`)
    assert.ok(!seen.has(pub), `duplicate public id ${pub}`)
    seen.add(pub)
  }
})

test("limit / tag normalization: >=1M -> 1,000,000 with no tag; below keeps the real value with a K tag; unknown omitted", () => {
  assert.deepEqual(traeCnLimitOf(1000000, 64000), { limit: { context: 1000000, output: 64000 } })
  assert.deepEqual(traeCnLimitOf(1048576, 0), { limit: { context: 1000000 } })
  assert.deepEqual(traeCnLimitOf(981504, 64000), { limit: { context: 981504, output: 64000 }, tag: "982K" })
  assert.deepEqual(traeCnLimitOf(116000, 16000), { limit: { context: 116000, output: 16000 }, tag: "116K" })
  assert.deepEqual(traeCnLimitOf(200000, 32000), { limit: { context: 200000, output: 32000 }, tag: "200K" })
  assert.deepEqual(traeCnLimitOf(undefined, 0), {})
})

test("public table: prefers the -max twin, keeps api.id raw, drops old names, ignores non-kept entries", () => {
  const listed = {
    "glm-5.3": { id: "glm-5.3", name: "GLM-5.3", limit: { context: 1000000, output: 16000 }, api: { id: "glm-5.3" } },
    "glm-5.3-max": { id: "glm-5.3-max", name: "GLM-5.3 (Max)", limit: { context: 1000000, output: 64000 }, api: { id: "glm-5.3-max" } },
    "glm-5v-turbo": { id: "glm-5v-turbo", name: "GLM-5V-Turbo", limit: { context: 200000, output: 32000 }, api: { id: "glm-5v-turbo" } },
    "glm-5.2": { id: "glm-5.2", name: "GLM-5.2", limit: { context: 1000000, output: 16000 }, api: { id: "glm-5.2" } },
    "kimi-k2.6": { id: "kimi-k2.6", name: "Kimi-K2.6", limit: { context: 200000, output: 32000 }, api: { id: "kimi-k2.6" } },
  }
  const table = traeCnPublicTable(listed)
  assert.deepEqual(Object.keys(table).sort(), ["glm-5.3", "glm-5v-turbo"])
  assert.equal(table["glm-5.3"].api.id, "glm-5.3-max")
  assert.equal(table["glm-5.3"].limit.output, 64000)
  assert.equal(table["glm-5.3"].limit.context, 1000000)
  assert.equal(table["glm-5.3"].name, "GLM-5.3")
  assert.equal(table["glm-5.3"].id, "glm-5.3")
  assert.equal(table["glm-5.3"].tag, undefined)
  assert.equal(table["glm-5v-turbo"].api.id, "glm-5v-turbo")
  assert.equal(table["glm-5v-turbo"].tag, "200K")
  assert.equal(Object.keys(traeCnPublicTable({})).length, 0)
})

test("request aliases: public id, raw base, raw -max and any case resolve to the same row; unknown is null", () => {
  const row = TRAE_CN_KEEP[0]
  assert.equal(traeCnKeepOf(row[1]), row)
  assert.equal(traeCnKeepOf(row[0]), row)
  assert.equal(traeCnKeepOf(row[0] + "-max"), row)
  assert.equal(traeCnKeepOf(row[0].toUpperCase()), row)
  assert.equal(traeCnKeepOf("no-such-model"), null)
  // every kept model is reachable by its public id
  for (const r of TRAE_CN_KEEP) assert.equal(traeCnKeepOf(r[1]), r, r[1])
})

test("config hook: the upstream fallback table is built for both providers", async () => {
  const cn = {}
  await (await TraeCNAuthPlugin({ client: {} })).config(cn)
  assert.ok(Object.keys(cn.provider["trae-cn"].models).length > 0)
  const gl = {}
  await (await TraeGlobalAuthPlugin({ client: {} })).config(gl)
  assert.ok(Object.keys(gl.provider["trae-global"].models).length > 0)
})

test("upstream credits (0.2.92+): outlasts counts dated packs after the soonest, ignores endless packs, caps at limit-used", () => {
  const { credits } = _internal
  const now = Date.parse("2026-12-24T00:00:00Z")
  const pack = (limit, used, end) => ({ entitlement_base_info: { quota: { credits_limit: limit }, ...(end ? { end_time: end } : {}) }, usage: { credits_amount: used } })
  const soon = new Date(now + 1000 * 3600).toISOString()
  const later = new Date(now + 20 * 24 * 3600 * 1000).toISOString()
  const c1 = credits({ user_entitlement_pack_list: [pack(2.51, 0, soon), pack(300, 0, later)] }, now, [])
  assert.equal(c1.lapsing, 2.51)
  assert.equal(c1.outlasts, 300)
  const c2 = credits({ user_entitlement_pack_list: [pack(2.51, 0, soon), pack(300, 0, null)] }, now, [])
  assert.equal(c2.lapsing, 2.51)
  assert.equal(c2.outlasts, 0, "a pack naming no end is not counted (upstream rule)")
  const c3 = credits({ user_entitlement_pack_list: [pack(2.51, 0, soon), pack(300, 10, later)] }, now, [])
  assert.equal(c3.outlasts, 290)
  const c4 = credits({ user_entitlement_pack_list: [pack(2.51, 0, soon), pack(300, 0, later)] }, now, [])
  assert.ok(c4.outlasts <= c4.limit - c4.used, "outlasts capped by limit-used")
  const c5 = credits({ user_entitlement_pack_list: [pack(100, 90, later)] }, now, [])
  assert.equal(c5.lapsing, 10)
  assert.equal(c5.outlasts, 0, "single pack: nothing outlasts")
})
