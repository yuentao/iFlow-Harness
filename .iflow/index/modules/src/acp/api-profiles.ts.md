## Responsibility
Kernel 侧 API profile 存储，面板持久化权威，写入 `~/.iflow/settings.json` 的 `apiProfiles` / `currentApiProfile`。

## Coupled files
`src/acp/auth.ts`
`src/acp/models-query.ts`
`src/acp/cli-tokens-limit.ts`

## Contract
`writeKernelApiProfile` 通过 `updateCliSettings` 做 read-modify-write，原地更新三项可编辑字段。

## Invariants
不可解析的已存在文件绝不覆盖。其他 CLI 写入的 profile 元数据必须保留。写入经临时文件加 rename。
