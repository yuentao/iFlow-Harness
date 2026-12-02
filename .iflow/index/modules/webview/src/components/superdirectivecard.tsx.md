# SuperDirectiveCard.tsx

## Responsibility
渲染 Super Agent 指令段：任务卡、动作回执、原始原因与工具调用卡（含失败横幅与状态 chip）。

## Coupled files
- `webview/src/components/ui.tsx`
- `webview/src/i18n.ts`
- `webview/src/format.ts`

## Contract
导出 `SuperDirectiveCard`、`SuperToolCallCard`、`SuperActionsToolCallCard`、`AssistantText`、`ThoughtText`。任务卡预览受 `TASK_PREVIEW_CHARS` / `TASK_PREVIEW_BLOCKS` 约束，超长可展开。

## Invariants
委派卡挂 `data-super-delegation-origin`（供 SuperDelegationFly 定位）。宿主 `superTasks` / `superTasksError` 优先，缺失回落到 `parseSuperDelegationPayload`。
