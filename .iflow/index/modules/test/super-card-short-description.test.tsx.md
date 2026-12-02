## Responsibility
jsdom 回归：子会话卡片显示委派时的一句话短描述，而非 progress 长文本；卡片可展开查看完整任务。

## Coupled files
`webview/src/components/SuperAgentBoard.tsx`
`shared/super-agent.ts`

## Contract
mock store/i18n；直接调用导出的 shortSuperSessionDescription 断言截断，DOM 断言行文本不含 progress 长串。

## Invariants
短描述长度受控；展开按钮与收起按钮成对出现。