## Responsibility
渲染 @ 提及弹窗：源动作行与文件/文件夹命中列表；无查询返回 null。
## Coupled files
无已确认的同批文件耦合；依赖由导入声明给出。
## Contract
导出 MentionSourceAction、ComposerMentionMenuProps、ComposerMentionMenu；props 含 mentionQuery、mentionHits。
## Invariants
mentionQuery 为 null 返回 null；mentionIndex 高亮行；mentionActiveRef 供父级滚动。