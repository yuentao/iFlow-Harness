## Responsibility
最小 MCP 服务器夹具，支持 stdio 与 --ws 两种模式，供 test/mcp-broker.test.ts 使用。
## Coupled files
test/mcp-broker.test.ts
## Contract
解析 --name；FAKE_MCP_* 环境变量控制日志、端口、入站请求与回复；提供 <name>_echo 与 <name>_slow 工具。
## Invariants
每个实例启动时向 FAKE_MCP_SPAWN_LOG 追加一行；stdin 按换行分帧；入站回复写入 FAKE_MCP_REPLY_LOG。