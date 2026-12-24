import assert from "node:assert/strict";
import { test } from "node:test";
import { createLexiploy } from "../index.mjs";

function fakeFetch(responses) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url, headers: init.headers || {} });
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return new Response(next.body === undefined ? null : JSON.stringify(next.body), {
      status: next.status ?? 200,
      headers: next.etag ? { etag: next.etag } : {},
    });
  };
  fn.calls = calls;
  return fn;
}

test("loads from the CDN URL and caches within ttl", async () => {
  const fetch = fakeFetch([{ body: { hi: "Hello" }, etag: '"a"' }]);
  const lx = createLexiploy({ project: "shop", fetch });
  assert.deepEqual(await lx.load("en", "common"), { hi: "Hello" });
  assert.deepEqual(await lx.load("en", "common"), { hi: "Hello" });
  assert.equal(fetch.calls.length, 1);
  assert.equal(fetch.calls[0].url, "https://lexiploy.com/shop/production/latest/en/common.json");
});

test("revalidates with If-None-Match and keeps the copy on 304", async () => {
  const fetch = fakeFetch([{ body: { hi: "Hello" }, etag: '"a"' }, { status: 304 }]);
  const lx = createLexiploy({ project: "shop", fetch, ttl: 0 });
  await lx.load("en");
  assert.deepEqual(await lx.load("en"), { hi: "Hello" });
  assert.equal(fetch.calls[1].headers["if-none-match"], '"a"');
});

test("falls back to the last copy, then to fallback, then to an empty object", async () => {
  const fetch = fakeFetch([{ body: { hi: "Hello" } }, new Error("offline"), new Error("offline"), new Error("offline")]);
  const lx = createLexiploy({ project: "shop", fetch, ttl: 0, fallback: { de: { common: { hi: "Hallo" } } } });
  await lx.load("en");
  assert.deepEqual(await lx.load("en"), { hi: "Hello" });
  assert.deepEqual(await lx.load("de"), { hi: "Hallo" });
  assert.deepEqual(await lx.load("fr"), {});
});

test("survives restarts through storage", async () => {
  const store = new Map();
  const storage = { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => void store.set(k, v) };
  await createLexiploy({ project: "shop", storage, fetch: fakeFetch([{ body: { hi: "Hello" } }]) }).load("en");
  const offline = createLexiploy({ project: "shop", storage, ttl: 0, fetch: fakeFetch([new Error("offline")]) });
  assert.deepEqual(await offline.load("en"), { hi: "Hello" });
});

test("i18next backend, format and plural", async () => {
  const lx = createLexiploy({ project: "shop", fetch: fakeFetch([{ body: { hi: "Hi {{name}}" } }]) });
  const data = await new Promise((resolve, reject) =>
    lx.backend().read("en", "common", (error, value) => (error ? reject(error) : resolve(value))),
  );
  assert.equal(lx.format(data.hi, { name: "Ann" }), "Hi Ann");
  assert.equal(lx.format("{{missing}}"), "{{missing}}");
  const m = { item_one: "1 item", item_few: "few items", item_many: "many items", item_other: "items" };
  assert.equal(lx.plural(m, "item", 1, "en"), "1 item");
  assert.equal(lx.plural(m, "item", 3, "uk"), "few items");
  assert.equal(lx.plural(m, "item", 5, "en"), "items");
  assert.throws(() => createLexiploy({}), /project is required/);
});

test("does not fetch locales or namespaces that would leave the project path", async () => {
  const fetch = fakeFetch([{ body: { hi: "Hello" } }]);
  const lx = createLexiploy({ project: "shop", fetch, fallback: { en: { common: { hi: "Hi" } } } });
  for (const [locale, ns] of [
    ["../../../evil/production/latest/en", "common"],
    ["..", "common"],
    [".", "common"],
    ["en/../../../evil/production/latest/en", "common"],
    ["en", "../../../../evil/production/latest/en/common"],
    ["en?x=", "common"],
    ["en#", "common"],
    ["en%2F..", "common"],
  ]) {
    assert.deepEqual(await lx.load(locale, ns), {}, `${locale} ${ns}`);
  }
  assert.equal(fetch.calls.length, 0);
  assert.deepEqual(await lx.load("zh-Hant_TW", "app.common"), { hi: "Hello" });
  assert.equal(fetch.calls[0].url, "https://lexiploy.com/shop/production/latest/zh-Hant_TW/app.common.json");
});
