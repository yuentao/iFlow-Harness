## Responsibility
验证 ChatPanel 的 OS 通知回退、权限请求通知与去重节流。

## Coupled files
无直接耦合文件；使用 VS Code 扩展上下文与临时目录。

## Contract
覆盖 ChatPanel、requestPermissionFromUser、postSound、openEditorTab、osNotify 测试钩子。

## Invariants
原生通知未触发时走 showInformationMessage；审批通知超时 5 分钟；重复权限请求被节流。