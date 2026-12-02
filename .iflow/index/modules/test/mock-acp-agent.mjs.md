## Responsibility
集成测试用的最小 mock ACP agent，在 stdio 上讲 NDJSON JSON-RPC。

## Coupled files
`test/`（仅被集成测试作为子进程启动）

## Contract
应答 initialize/session/new，prompt 时流式发 `session/update`，可发 `session/request_permission`。

## Invariants
`ACP_MOCK_MODE` 注入 `timeout_prompt`/`hang_initialize`/`error_initialize`/`sandbox_escape`。`ACP_MOCK_ENV_DUMP`、`ACP_MOCK_ARGV_DUMP`、`ACP_MOCK_SESSION_DUMP`、`ACP_MOCK_AUTH_DUMP` 仅作诊断输出。
