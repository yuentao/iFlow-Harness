## Responsibility
QQ 通道的面板接线单测；覆盖停止、任务动作、配置测试、解绑、入站消息与设置同步。
## Coupled files
使用 ChatPanel、capQqTaskProjection、isQqHealthHealthy、QqSettingsIo、QqConfig 与 vscode 桩。
## Contract
仅测试文件；Vitest；通过 PanelInternals 访问内部方法与 qq 服务。
## Invariants
设置写入走注入 io；停止/解绑/任务动作均用 vi.fn 桩；不依赖真实 QQ 连接。