## Responsibility
解析超流体独立 API 端点、模型与规格；纯逻辑，零 VSCode / IO。

## Coupled files
与 `src/panel/settings-write-service.ts` 的 Profile 读写纪律相关；无导入边。

## Contract
导出 `resolveSuperEndpoint`、`resolveSuperModel`、`resolveSuperApiSpec` 及输入/结果类型。

## Invariants
只接收 Profile 指针与库；不新增 SecretStorage key，不写盘。