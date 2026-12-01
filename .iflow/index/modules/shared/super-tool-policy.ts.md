# shared/super-tool-policy.ts

## Responsibility
实现子会话工具白名单与 MCP 服务器白名单的归一化及配置过滤纯逻辑。

## Coupled files
含 SessionSettings 类型导入，解析后源路径未在受控文件列表中展开。

## Contract
导出 normalizeAllowlist、buildChildSessionSettings 及 Trust 变体函数。

## Invariants
白名单均空时返回 undefined；MCP 过滤返回白名单与 broker 列表的交集。