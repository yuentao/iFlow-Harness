## Responsibility
定义 VS Code 扩展构建与 Webview 监听任务。

## Coupled files
.vscode/launch.json

## Contract
提供 npm: build（运行 npm run build）与 npm: watch（后台运行 npm run webview:dev）。

## Invariants
npm: build 使用 $tsc 问题匹配器且在 ${workspaceFolder} 执行。