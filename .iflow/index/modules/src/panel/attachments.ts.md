## Responsibility
暂存拖拽/粘贴附件到 OS 临时目录。负责会话目录布局与过期清理。

## Coupled files
未从摘录确认调用方。

## Contract
导出 ATTACHMENT_TMP_ROOT、ATTACHMENT_TMP_MAX_AGE_MS、base64DecodedByteLength、attachmentSessionDir、sweepStaleAttachmentDirs。

## Invariants
session id 仅保留 [\w.-] 并拼到根下。清理尽力而为，不抛错并返回删除数。