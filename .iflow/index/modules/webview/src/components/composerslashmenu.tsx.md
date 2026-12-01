## Responsibility
渲染斜杠命令弹窗；显示全部前缀匹配，支持活动行高亮与选择。
## Coupled files
无已确认的同批文件耦合；依赖由导入声明给出。
## Contract
导出 ComposerSlashMenuProps、ComposerSlashMenu；props 含 matches、activeIndex、activeRef、onPick。
## Invariants
matches 为空返回 null；onMouseDown 阻止默认；activeRef 用于滚动活动行。