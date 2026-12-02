## Responsibility
单元测试超流体端点/模型/API 规格解析与持久化会话往返。
## Coupled files
导入 vitest、node:fs、shared/super-profile.js、shared/super-agent.js。
## Contract
无导出；覆盖 resolveSuperEndpoint、resolveSuperModel、resolveSuperApiSpec、toPersistedSuperSession、fromPersistedSuperSession。
## Invariants
端点按任务级 profileId、超流体指针、主模型等优先级解析；非法配置不误命中；持久化往返保留字段。