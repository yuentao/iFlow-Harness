## Responsibility
端到端探针：验证 session/prompt 返回 usage.lastRequestInputTokens，且 IFLOW_USAGE_REPORT=0 抑制该字段。

## Coupled files
test/fixtures/probe-web-search.mjs

## Contract
通过 IFLOW_CLI_ENTRY 指向 vendored bundle/entry.js；硬超时 180s；需要 ~/.iflow/settings.json 凭据。

## Invariants
默认环境下 lastRequestInputTokens 必须为大于 0 的数字；IFLOW_USAGE_REPORT=0 时该字段不出现。
