# test/super-tool-channel-protocol.test.ts

## Responsibility
契约测试 super-agent-loader 的工具 schema 与消息协议声明。

## Coupled files

## Contract
createRequire 直接 require loader；StubBase 复刻 CLI 0.5.19 工具基类构造签名与 schema getter；断言 tasks schema、validateToolParams 与 execute。

## Invariants