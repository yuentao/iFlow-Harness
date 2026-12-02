# shared/super-profile.ts

## Responsibility
子会话独立 API 端点与模型解析，纯逻辑且零 VSCode 与 IO 依赖。

## Coupled files
无直接模块导入；摘要注释提及 src/panel/settings-write-service.ts。

## Contract
导出 resolveSuperEndpoint、resolveSuperModel、resolveSuperApiSpec 及配置类型。

## Invariants
纯逻辑且不写盘，不新增 SecretStorage 键；按任务覆盖与指针顺序解析。