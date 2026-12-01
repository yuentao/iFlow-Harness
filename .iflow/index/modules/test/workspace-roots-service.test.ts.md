## Responsibility
直接测试 WorkspaceRootsService 的根目录选择、投影三态与 panel.ts 接线锁。

## Coupled files
导入 shared/messages.js、src/panel/workspace-roots-service.js；读取 src/panel/panel.ts。

## Contract
使用 fake deps 构造服务；锁定首个 VSCode 根为 index 0、applied 三态与 add_dirs cwd 规则。

## Invariants
首个工作区根保持在索引 0；空选择归一为完整根；服务不得导入 src/panel/panel.ts。