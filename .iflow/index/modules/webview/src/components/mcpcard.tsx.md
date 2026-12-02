## Responsibility
设置页 MCP 分区：列出服务器条目，支持新增/编辑/删除、工具详情、目录浏览与状态刷新。

## Coupled files
- `webview/src/components/ui.tsx`
- `shared/messages.ts`

## Contract
- 导出 `McpSection({ busy, onHeader })`；`onHeader` 为 `SectionHeaderSetter`。
- 表单键限于 `command`/`args`/`env`/`url`/`headers`/`type`/`description`。

## Invariants