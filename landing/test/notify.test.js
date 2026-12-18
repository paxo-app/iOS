import test from "node:test";
import assert from "node:assert/strict";
import { createHandler, normalizeEmail } from "../api/notify.js";

function fakeRedis() {
  const counts = new Map();
  const list = new Map();
  return {
    list,
    async incr(key) { counts.set(key, (counts.get(key) ?? 0) + 1); return counts.get(key); },
    async expire() { return 1; },
    async hsetnx(_key, field, value) { if (list.has(field)) return 0; list.set(field, value); return 1; },
  };
}

function call(handler, { method = "POST", body, ip = "1.1.1.1" } = {}) {
  return new Promise((resolve) => {
    const res = {
      headers: {},
      setHeader(k, v) { this.headers[k] = v; },
      status(code) { this.code = code; return this; },
      json(payload) { resolve({ code: this.code, payload, headers: this.headers }); },
    };
    handler({ method, body, headers: { "x-forwarded-for": ip } }, res);
  });
}

test("이메일을 정규화한다", () => {
  assert.equal(normalizeEmail("  Foo@Example.COM "), "foo@example.com");
  assert.equal(normalizeEmail("nope"), null);
  assert.equal(normalizeEmail("a@b"), null);
  assert.equal(normalizeEmail(42), null);
});

test("유효한 이메일을 한 번만 저장한다", async () => {
  const redis = fakeRedis();
  const handler = createHandler(redis);
  assert.equal((await call(handler, { body: { email: "A@example.com" } })).code, 200);
  assert.equal((await call(handler, { body: { email: "a@example.com" } })).code, 200);
  assert.deepEqual([...redis.list.keys()], ["a@example.com"]);
});

test("잘못된 요청을 거절한다", async () => {
  const handler = createHandler(fakeRedis());
  assert.equal((await call(handler, { body: { email: "bad" } })).code, 400);
  assert.equal((await call(handler, { body: undefined })).code, 400);
  const get = await call(handler, { method: "GET" });
  assert.equal(get.code, 405);
  assert.equal(get.headers.Allow, "POST");
});

test("숨은 칸이 채워진 요청은 저장하지 않는다", async () => {
  const redis = fakeRedis();
  const res = await call(createHandler(redis), { body: { email: "bot@example.com", company: "x" } });
  assert.equal(res.code, 200);
  assert.equal(redis.list.size, 0);
});

test("같은 IP의 연속 요청을 제한한다", async () => {
  const handler = createHandler(fakeRedis());
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await call(handler, { body: { email: `u${i}@example.com` } })).code);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429]);
});

test("저장 실패는 500으로 답한다", async () => {
  const handler = createHandler({ async incr() { throw new Error("down"); } });
  assert.equal((await call(handler, { body: { email: "a@example.com" } })).code, 500);
});
