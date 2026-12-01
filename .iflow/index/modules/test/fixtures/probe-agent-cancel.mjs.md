## Responsibility
E2E 探针：验证 _iflow/agent/cancel 对未知 agentId 返回 not_found，并能取消真实子代理。
## Coupled files
无仓库内耦合；依赖外部 CLI bundle。
## Contract
stdio 启动 --experimental-acp --stream；JSON-RPC 2.0；调用 session/new、session/prompt、_iflow/agent/cancel；回答权限、问题、计划退出请求。
## Invariants
未知 agentId 必须返回 {stopped:false,reason:"not_found"}；真实子代理取消后返回 stopped:true；超时使用 Promise.race。