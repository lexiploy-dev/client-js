# @lexiploy/client

Loads i18next translations from the [Lexiploy](https://lexiploy.com) CDN. One file, no dependencies.
Works in browsers, Node.js and SSR (Next.js, Nuxt, Remix), Cloudflare Workers, Deno, Bun and React Native.

- In-memory cache for `ttl` (60 s), then revalidation with `If-None-Match` (a `304` costs no body).
- When the CDN is unreachable: the last good copy, then `fallback`, then `{}`. `load()` never throws.
- Optional `storage` (localStorage, AsyncStorage) keeps translations across restarts.

```sh
npm install @lexiploy/client
```

## With i18next

React, Vue, Angular and Svelte all use i18next the same way (`react-i18next`, `i18next-vue`, `angular-i18next`):

```js
import i18next from "i18next";
import { createLexiploy } from "@lexiploy/client";
import en from "./locales/en/common.json";

const lx = createLexiploy({ project: "shop", fallback: { en: { common: en } } });
i18next.use(lx.backend()).init({ lng: "en", fallbackLng: "en", ns: ["common"] });
```

## Without i18next

```js
const lx = createLexiploy({ project: "shop" });
const m = await lx.load("de", "emails");
lx.format(m["welcome.subject"], { name: "Ann" });          // "Willkommen, Ann!"
lx.plural(m, "cart.items", 3, "uk");                        // picks cart.items_few
```

## Options

| Option | Default | Meaning |
|---|---|---|
| `project` | required | Project slug in Lexiploy |
| `environment` | `production` | Environment to load |
| `cdn` | `https://lexiploy.com` | CDN base URL |
| `ttl` | `60000` | Milliseconds before a file is revalidated |
| `fallback` | `{}` | `{ [locale]: { [namespace]: messages } }` used when nothing else is available |
| `storage` | `null` | `{ getItem, setItem }`, sync or async |
| `fetch` | `globalThis.fetch` | Custom fetch |
| `fetchOptions` | `{}` | Extra options for every request |

Files come from `https://lexiploy.com/<project>/<environment>/latest/<locale>/<namespace>.json`. They are public
interface strings: never put secrets into them. Full guide: https://lexiploy.com/integrate.md

## License

MIT, see [LICENSE](LICENSE).
