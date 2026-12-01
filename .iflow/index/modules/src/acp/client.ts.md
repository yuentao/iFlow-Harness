## Responsibility
ACP JSON-RPC 客户端，启动子进程、初始化会话、处理文件读写/权限/提问回调，并限制路径边界。
## Coupled files
src/acp/jsonrpc.ts, src/acp/protocol.ts
## Contract
导出 AcpClient、AcpClientOptions、AcpClientCallbacks、PathBoundaryError；通过 JsonRpcPeer 发送 ACP 请求并转发会话事件。
## Invariants
agent 文件路径必须位于 cwd 或 allowedRoots 联合根内；越界抛 PathBoundaryError。