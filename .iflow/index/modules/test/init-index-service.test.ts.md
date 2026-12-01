# test/init-index-service.test.ts

## Responsibility
覆盖 init 索引生成服务：full 与 incremental 模式、卡片写入、manifest 与 AGENTS.md 指针块。

## Coupled files

## Contract
校验 makeModuleId 得出的 modules/<id>.md 卡片路径、parseIndexEnvelope 解析与静态卡片回退。

## Invariants
相同输入第二次运行不产生写入；漂移卡片路径经 sanitize，未知名改为静态卡片。
