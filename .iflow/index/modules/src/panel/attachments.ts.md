## Responsibility
每会话暂存附件目录的布局定义、上传字节数换算与过期清理。无 `vscode` 依赖，便于单测。

## Coupled files
`src/panel/panel.ts` 调用目录与清理；`src/panel/attachments.ts` 自身导出路径方案。

## Contract
导出 `ATTACHMENT_TMP_ROOT`、`ATTACHMENT_TMP_MAX_AGE_MS`、`base64DecodedByteLength`、`attachmentSessionDir`、`sweepStaleAttachmentDirs`。会话 id 经 `[^\w.-]` 替换为 `_`。

## Invariants
暂存根位于 `os.tmpdir()` 下的 `iflow-harness-attachments`。清理按 mtime 判定，永不抛错。