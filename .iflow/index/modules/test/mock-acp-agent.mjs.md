## Responsibility
提供集成测试用的最小 ACP mock agent，NDJSON JSON-RPC 脚本化响应。
## Coupled files
使用 node:fs；通过 ACP_MOCK_* 环境变量导出 env/argv/session/auth 转储。
## Contract
处理 initialize、session/new、prompt、session/update、session/request_permission；支持 ACP_MOCK_MODE 故障注入。
## Invariants
env 转储在读取 stdin 前写入；session/auth 转储为 JSONL 追加；诊断失败不影响 mock。