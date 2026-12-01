# test/init-index-scope-drift.test.ts

## Responsibility
用 FakeIndexFs 覆盖 runIndexGeneration 的 scope 配置漂移与 manifest schema 迁移场景。

## Coupled files

## Contract
依赖注入 IndexGenerationDeps，包含 listFiles、listIndexFiles、读写与 completion 回调。

## Invariants
临时目录在 afterAll 递归删除；旧或未来 schema 版本按 INIT_INDEX_SCHEMA_VERSION 处理。
