## Responsibility
归一化、校验并门控 iflow.qq.* 配置，收敛脏值并记录 warnings。

## Coupled files
输入未列出可确认的耦合文件路径。

## Contract
导出 QqConfig、normalizeQqConfig、validateQqConfig、isWorkspaceCompatible、checkQqStartupGate、QQ_SECRET_KEYS。

## Invariants
纯逻辑不打印 secret；非法值收敛默认并写入 warnings；校验只报问题不修正。