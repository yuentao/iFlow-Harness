## Responsibility
U1 用量来源标注的运行时契约测试：来源枚举、`emptySessionUsage` 向后兼容、完整标注快照往返。

## Coupled files
- `shared/messages.ts`

## Contract
以 `UsageNumberSource`、`ModelMetadataSource` 数组字面量断言枚举全集；对 `SessionUsageUi` 使用 `toMatchObject`/属性断言。

## Invariants
`emptySessionUsage()` 不含 `sources`/`capturedAt`/`sourceUrl`；旧布尔字段 `estimated`、`usageAuthoritative` 形状不变；数值字段往返无损。