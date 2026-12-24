# Patch guidelines

- Keep fixes narrow: change only what the vulnerability needs. No new dependencies; the library stays one
  dependency-free file that runs in browsers, Node 18+, Workers, Deno, Bun and React Native.
- `load()` must keep its contract: it never throws and falls back to the last good copy, then `fallback`, then `{}`.
- Add a regression test to `test/client.test.mjs` (use `fakeFetch`) that fails before the fix and passes after.
- Update `index.d.ts` and `README.md` if the public behaviour changes.
- Run the tests: `npm test` (Node's built-in runner, no install needed). There is no formatter or linter
  configured; follow the existing style (2 spaces, double quotes, semicolons).
- Offline check: `docker build -f .oss-scanner/Dockerfile -t oss-client-js . && docker run --rm --network none oss-client-js`.
