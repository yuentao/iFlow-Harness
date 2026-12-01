# test/attachments.test.ts

## Responsibility
测试附件暂存目录路径清理 attachmentSessionDir 与过期会话清扫 sweepStaleAttachmentDirs。

## Coupled files
依赖 src/ 下 attachments 导出符号、node:fs、node:os、node:path 与 vitest。

## Contract
通过 root 参数注入临时目录，断言路径分隔符转义及超期目录清理数量。

## Invariants
会话 ID 不可逃逸 ATTACHMENT_TMP_ROOT；清扫缺失目录或异常条目时不抛出异常。