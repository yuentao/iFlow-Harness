# test/assets.test.ts

## Responsibility
使用临时目录测试 AssetsService 对命令、代理与技能资产的扫描及读写删流程。

## Coupled files
依赖 src/ 下 AssetsService、shared/ 消息类型、node:fs/os/path 与 vitest。

## Contract
通过 post 捕获 assetsState、assetContent、assetSaved、assetDeleted 消息断言服务行为。

## Invariants
每个用例创建独立临时目录并在 afterEach 清理；按递归命令、顶层代理与 SKILL.md 规则扫描。