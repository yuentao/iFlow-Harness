## Responsibility
E2E 探针：验证 _iflow/mcp/status 默认返回 available:true 与 discoveryState，IFLOW_MCP_STATUS=0 返回 available:false。
## Coupled files
无仓库内耦合；依赖外部 CLI bundle。
## Contract
启动 --experimental-acp --stream；initialize 后 session/new；调用 _iflow/mcp/status；默认与禁用环境各跑一次。
## Invariants
默认结果 available 必须为 true；discoveryState 必须为字符串；禁用结果 reason 必须为 disabled；硬超时 60s。