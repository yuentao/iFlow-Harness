## Responsibility
批次1B 工具通道协议契约测试：super-agent-loader 依赖字段 schema 与消息协议声明。

## Coupled files
`vendor/iflow-fork/bundle/super-agent-loader.cjs`
`shared/messages.ts`

## Contract
以 `createRequire` 直接 require loader CJS，用 StubBase 复刻工具基类构造与 schema getter；断言 `tasks` 字段 schema、`validateToolParams`、`execute` 与 `WebviewToHost`/`HostToWebview` 消息（`superRetryWave`、`superRetryFailed`、`requestSuperResidueList`、`superResidueHandle`、`superResidueList`）。

## Invariants
不改 vendor bundle 其它部分。loader 仅依赖基类构造签名与 schema getter 两个面。
