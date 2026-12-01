## Responsibility
锁定底部压缩上下文按钮的 UI 契约。

## Coupled files
依赖 vitest、react、react-dom/client；覆盖 Composer、store、i18n 与 ui。

## Contract
单击只发一条 compressNow；本地 1.5s 防抖；禁用态覆盖未就绪、生成、停止、压缩中、无内容。

## Invariants
页面只有一个压缩按钮；禁用时点击不发消息；图标为 chevrons-down-up。