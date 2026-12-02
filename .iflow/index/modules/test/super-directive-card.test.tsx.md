## Responsibility
回归测试：SuperDirectiveCard 渲染 ```super-agent 围栏、任务卡与收栏/截断/折叠行为。

## Coupled files
- `test/super-directive-card.test.tsx`

## Contract
jsdom 环境。mock store 与发送函数。覆盖不闭合围栏、非法 JSON、未知语言、缩进围栏、混合段落渲染、任务体折叠与展开、工具卡样式。

## Invariants
