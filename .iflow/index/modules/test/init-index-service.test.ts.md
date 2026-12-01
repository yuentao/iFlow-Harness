## Responsibility
测试 init-index 服务：生成卡片/manifest、更新 memory、增量复用、解析 envelope 与清洗路径引用。
## Coupled files
test/init-index-service.test.ts；摘录未给出外部导入路径。
## Contract
FakeIndexFs 与 scene 构造依赖；runIndexGeneration 全量/增量；检查写入、卡片、manifest 与 symbols。
## Invariants
覆盖旧 manifest 无变更不重写；envelope 容错；卡片路径引用按已知路径清洗。