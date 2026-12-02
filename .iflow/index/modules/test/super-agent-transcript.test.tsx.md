## Responsibility
覆盖 SuperAgentBoard 的实时操作对话框：工具卡片、思考切换、会话合并与恢复态渲染。

## Coupled files

## Contract
以 jsdom 挂载 SuperAgentBoard 与 BlockView，按文本或 aria-label 定位按钮并断言渲染内容。

## Invariants
Mock Observer 替代 ResizeObserver；测试依赖 data-testid 与 role 选择器定位节点。