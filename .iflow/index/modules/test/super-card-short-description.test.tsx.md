## Responsibility
jsdom 回归：子会话卡片显示委派时的一句话短描述，不平铺 progress 长文本。

## Coupled files
webview/src/components/SuperAgentBoard.tsx；shared/super-agent.ts

## Contract
断言导出的 shortSuperSessionDescription 截断长 task；卡片按钮文本为短描述，长描述可展开。

## Invariants
200 字长 task 被截断；多段 task 只取短描述；长 progress 英文文本不出现在卡片正文。