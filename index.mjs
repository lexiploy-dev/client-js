// Lexiploy client: loads i18next JSON from the Lexiploy CDN with caching and fallback.
// One file, no dependencies. Works in browsers, Node/SSR (Next.js, Nuxt, Remix), Workers,
// Deno, Bun and React Native.
//
//   import { createLexiploy } from "@lexiploy/client"; // or https://lexiploy.com/sdk/js/lexiploy.mjs
//   const lx = createLexiploy({ project: "shop", fallback: { en: { common: bundledEn } } });
//   const messages = await lx.load("en", "common");        // {"menu.play": "Play", …}
//
// With i18next (React, Vue, Angular, Svelte — all use i18next the same way):
//   i18next.use(lx.backend()).init({ lng: "en", ns: ["common"], fallbackLng: "en" });
//
// Caching: in memory for `ttl` ms, then revalidated with If-None-Match (304 costs no body).
// When the CDN is unreachable the last good copy is used, then `fallback`, then {}.
// Pass `storage` (localStorage, AsyncStorage-like {getItem,setItem}) to survive restarts.

export function createLexiploy(options) {
  const {
    project,
    environment = "production",
    cdn = "https://lexiploy.com",
    ttl = 60_000,
    fallback = {},
    storage = null,
    fetch: fetchImpl = globalThis.fetch,
    fetchOptions = {},
  } = options;
  if (!project) throw new Error("lexiploy: project is required");
  const memory = new Map(); // url → {etag, data, at}
  const inflight = new Map();

  // Locale and namespace become URL path segments, and they often come from the visitor (?lng=,
  // Accept-Language, a cookie). Only plain codes are fetched: "/", "?", "#", "%" or a leading "."
  // would let "../../other/production/latest/en" load another project's files from the CDN.
  const isSafeSegment = (value) => typeof value === "string" && /^[A-Za-z0-9@_-][A-Za-z0-9@._-]{0,127}$/.test(value);
  const own = (object, key) => (object != null && Object.hasOwn(object, key) ? object[key] : undefined);
  const fallbackFor = (locale, ns) => own(own(fallback, locale), ns) ?? {};

  const urlFor = (locale, ns) => `${cdn.replace(/\/$/, "")}/${project}/${environment}/latest/${locale}/${ns}.json`;

  async function readStored(url) {
    if (!storage) return null;
    try {
      const raw = await storage.getItem(`lexiploy:${url}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async function writeStored(url, entry) {
    if (!storage) return;
    try {
      await storage.setItem(`lexiploy:${url}`, JSON.stringify(entry));
    } catch {
      // storage full or blocked: memory cache still works
    }
  }

  async function refresh(url, previous) {
    const headers = { ...(fetchOptions.headers || {}) };
    if (previous?.etag) headers["if-none-match"] = previous.etag;
    const response = await fetchImpl(url, { ...fetchOptions, headers });
    if (response.status === 304 && previous) return { ...previous, at: Date.now() };
    if (!response.ok) throw new Error(`lexiploy: ${response.status} ${url}`);
    const entry = { etag: response.headers.get("etag"), data: await response.json(), at: Date.now() };
    await writeStored(url, entry);
    return entry;
  }

  /** Messages for one locale and namespace; never throws. */
  async function load(locale, ns = "common") {
    if (!isSafeSegment(locale) || !isSafeSegment(ns)) return fallbackFor(locale, ns);
    const url = urlFor(locale, ns);
    let entry = memory.get(url) ?? (await readStored(url));
    if (entry && Date.now() - entry.at < ttl) return entry.data;
    if (!inflight.has(url)) {
      inflight.set(
        url,
        refresh(url, entry)
          .then((next) => {
            memory.set(url, next);
            return next;
          })
          .catch(() => entry ?? null)
          .finally(() => inflight.delete(url)),
      );
    }
    entry = await inflight.get(url);
    return entry?.data ?? fallbackFor(locale, ns);
  }

  /** i18next backend plugin. */
  function backend() {
    return {
      type: "backend",
      init() {},
      read(language, namespace, callback) {
        load(language, namespace).then((data) => callback(null, data), (error) => callback(error, false));
      },
    };
  }

  /** Interpolates {{var}} like i18next, for use without i18next (emails, server code). */
  function format(text, vars = {}) {
    return String(text ?? "").replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
  }

  /** Picks key_one/_few/… by Intl.PluralRules; falls back to key_other, then key. */
  function plural(messages, key, count, locale) {
    const category = new Intl.PluralRules(locale).select(count);
    return messages[`${key}_${category}`] ?? messages[`${key}_other`] ?? messages[key];
  }

  return { load, backend, format, plural, url: urlFor };
}
