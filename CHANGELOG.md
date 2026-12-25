# Changelog

## 1.0.1

**Security fix. Update if the locale or namespace can come from a visitor (`?lng=`, a cookie, `Accept-Language`).**

- `load()` and the i18next backend accept only plain locale and namespace codes. Before, a value such as
  `../../other-project/production/latest/en` loaded the translations of another Lexiploy project, so a link could
  replace the texts of a page, or run a script where translations are inserted as HTML. Such values now return `fallback`.
- `fallback` is read by own properties only, so names such as `__proto__` return `{}`.

## 1.0.0

- First release.
