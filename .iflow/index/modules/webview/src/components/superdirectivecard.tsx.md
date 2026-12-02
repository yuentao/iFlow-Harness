## Responsibility
渲染 Super 指令段：任务卡、动作卡与工具调用卡。

## Coupled files
与 `react` 的 useState/useMemo/useRef 协作；消费 `SuperDirectiveSegment`、`ToolBlock`、`SuperActionReceipt` 等消息类型。

## Contract
导出 `SuperDirectiveCard`、`SuperToolCallCard`、`SuperActionsToolCallCard`、`AssistantText`、`ThoughtText`。

## Invariants
任务预览限 200 字符 / 3 块，Super 工具预览限 200 字符 / 2 块；payload 原文不过字典；动作回执按 reason 显示失败原因。