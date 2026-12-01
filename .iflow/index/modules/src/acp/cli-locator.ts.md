## Responsibility
定位 iflow CLI/Node，构建 ACP 命令并准备 vendor 运行时。
## Coupled files
无确认的仓库内依赖。
## Contract
导出 IflowCommand、LocatorPaths、buildAcpCommand、locateNodeExecutable、concealNodeExecutable、resolveVendoredEntry。
## Invariants
Node 最低主版本 20；MCP allowlist 使用 --allowed-mcp-server-names 与 sentinel。