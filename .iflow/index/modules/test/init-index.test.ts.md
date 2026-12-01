## Responsibility
单元测试 shared/init-index 工具：manifest 解析/迁移、别名、hash、diff、预算、分组、漂移、中心性与路径清洗。
## Coupled files
shared/init-index.js；test/init-index.test.ts。
## Contract
导入常量与函数；sampleManifest 往返；断言 schema 版本、指针可达、token 预算与 sanitizeCardPathRefs。
## Invariants
未来 schema 版本被拒绝；空 diff 无变化；非法路径引用被清洗。