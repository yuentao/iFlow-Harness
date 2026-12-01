## Responsibility
提供最小 ACP mock agent，通过 stdio NDJSON 响应集成测试脚本。
## Coupled files
无仓库内导入；仅 Node.js 标准库。
## Contract
支持 initialize、session/new、prompt、session/update、session/request_permission 与失败注入。
## Invariants
可选 dump 环境变量写出 env、argv、auth、session；sandbox_escape 触发边界测试。