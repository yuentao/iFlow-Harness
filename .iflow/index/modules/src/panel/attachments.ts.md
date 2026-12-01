## Responsibility
管理拖拽/粘贴附件的临时暂存目录布局、按会话隔离路径，并清理过期目录。
## Coupled files
无仓库内文件耦合；仅使用 node:os、node:path、node:fs/promises。
## Contract
导出 ATTACHMENT_TMP_ROOT、ATTACHMENT_TMP_MAX_AGE_MS、base64DecodedByteLength、attachmentSessionDir、sweepStaleAttachmentDirs。
## Invariants
session id 经清洗后不能逃逸 ATTACHMENT_TMP_ROOT；清理按 mtime 尽力而为。