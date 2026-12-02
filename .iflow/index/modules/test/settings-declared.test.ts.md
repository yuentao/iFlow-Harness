## Responsibility
Global regression lock that reads `package.json`, `package.nls.json`, `package.nls.zh-cn.json` from disk and scans `src/` for `iflow.*` setting references.

## Coupled files
`package.json`, `package.nls.json`, `package.nls.zh-cn.json`, `src/`.

## Contract
Checks all `iflow.*` settings are declared, bilingual nls key sets match, and every declared key is referenced in source. `ALL_KEYS` snapshot must be updated for new settings.

## Invariants
Runs without VSCode runtime. Any new `iflow.*` setting requires `ALL_KEYS` update plus both nls files, otherwise test fails.