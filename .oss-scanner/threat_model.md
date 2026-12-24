# Threat model: @lexiploy/client (JavaScript)

A single-file library (`index.mjs`, no dependencies) that downloads i18next translation JSON from the Lexiploy
CDN, caches it in memory and optional `storage`, and hands it to i18next or to the app. It runs in browsers, in
Node/SSR servers (shared between many visitors), in Workers, Deno, Bun and React Native.

## In scope

- `index.mjs`: `createLexiploy`, `load`, `backend().read`, `format`, `plural`, `url`.
- `index.d.ts` only where the types promise behaviour the code does not keep.
- `.github/workflows/*`: CI and the npm publish workflow (trusted publishing).

## Adversarial inputs

- `locale` and `ns` passed to `load()` / `backend().read()`. In real apps they come from the visitor:
  `?lng=`, `Accept-Language`, cookies, `localStorage` (i18next language detectors), route params.
- The CDN response: status, headers (`ETag`) and body. Treat the body as untrusted JSON of any shape and size.
- Values read back from `storage` (localStorage can be written by any script on the origin; treat as
  low-trust, same-origin).
- `vars` passed to `format()` (often user data such as names) and the translation strings themselves.

## Trusted (out of scope)

- Options set by the developer in code: `project`, `environment`, `cdn`, `fetch`, `fetchOptions`, `fallback`.
  Pointing `cdn` at a hostile server is the developer's choice, not a vulnerability.
- The content of the developer's own Lexiploy project (anyone who can publish to it can already change the site's
  text).
- How the app renders strings. The library returns plain strings; HTML escaping is i18next's or the framework's
  job. `format()` does not escape and is documented for plain-text use.
- Bugs that need a malicious `fetch` implementation, a modified `globalThis`, or prototype pollution from
  elsewhere in the app.

## Severity rubric

- Critical: code execution in the host app from CDN data or visitor input alone (e.g. `eval`, `Function`,
  prototype pollution that reaches a gadget in a default setup).
- High: visitor input makes an SSR server serve attacker-chosen translations to *other* visitors (shared cache
  poisoning), or leaks `fetchOptions` headers (auth tokens) to another host.
- Medium: visitor input makes the client fetch files outside the configured project/environment
  (path traversal in the URL), so a crafted link shows attacker text on the victim site; unbounded memory
  growth in a long-running SSR process from visitor-chosen locales.
- Low: crashes or `load()` throwing despite the "never throws" contract on malformed CDN data; wrong cache
  revalidation that serves stale data longer than `ttl`; `storage` entries that break the client.

## Useful proofs of concept

- A `node:test` case in `test/client.test.mjs` using the existing `fakeFetch` helper that records the URLs
  fetched and asserts what must not happen.
- A small script that wires `createLexiploy` into `i18next` with a language detector value and shows the URL that
  is requested.
- For SSR issues: two `load()` calls with different visitor inputs on one client instance, showing one visitor's
  input changes what the other receives.
