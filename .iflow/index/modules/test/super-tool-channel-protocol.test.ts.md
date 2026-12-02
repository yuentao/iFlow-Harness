## Responsibility
工具通道协议契约测试：校验 `super-agent-loader` 依赖字段 schema 与消息协议声明。

## Coupled files
`vendor/iflow-fork/bundle/super-agent-loader.cjs`、`shared/messages.ts`。

## Contract
经 `createRequire` 加载 loader；覆盖 `create`、`tasks` 字段 schema、`validateToolParams`、`execute` 与双向消息类型。

## Invariants
loader 按 CJS 直接 require；schema 暴露 `tasks.items.properties`；消息覆盖重试、残留列表与残留处理。