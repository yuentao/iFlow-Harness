# shared/super-tool-policy.ts

## Responsibility
子会话工具与 MCP 白名单的纯逻辑，零 VSCode 依赖，可单测。

## Coupled files
import type { SessionSettings } from "../src/acp/protocol.js"。调用方据此决定 session/new settings 与 buildAcpCommand 的 MCP 过滤参数。

## Contract
导出 normalizeAllowlist、buildChildSessionSettings、effectiveMcpServerNames、buildChildSessionSettingsForTrust、effectiveMcpServerNamesForTrust。

## Invariants
两个白名单都空时返回 undefined，保持不传 settings 的既有行为。MCP 过滤走进程级 --allowed-mcp-server-names。白名单先 trim、去空串、去重。
