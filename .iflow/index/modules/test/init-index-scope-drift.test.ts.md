## Responsibility
测试 init-index 作用域与漂移：全量/增量生成、配置变更、drift report、旧 schema 迁移。
## Coupled files
src/memory/init-index.js；shared/init-index.js；test/init-index-scope-drift.test.ts。
## Contract
FakeIndexFs 模拟文件；runIndexGeneration 跑全量/增量；读取 manifest、drift report 与 schema 版本。
## Invariants
临时目录 afterAll 清理；hashContent 参与模块条目；scope 配置变化触发漂移。