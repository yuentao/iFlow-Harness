## Responsibility
管理拖放或粘贴附件在 OS 临时目录的分会话暂存路径、base64 解码字节计算及过期目录清理。

## Coupled files
无直接仓内源码耦合；仅依赖 `node:os`、`node:path`、`node:fs/promises`，注释提及 `src/panel/panel.ts`。

## Contract
导出附件根目录与过期常量，以及 `base64DecodedByteLength`、`attachmentSessionDir`、`sweepStaleAttachmentDirs`。

## Invariants
不引入 `vscode`；`attachmentSessionDir` 过滤非 `[\w.-]` 字符防逃逸；`sweepStaleAttachmentDirs` 尽力清理不抛错。