## Responsibility
配置 VS Code 扩展宿主的 F5 本地调试启动项。

## Coupled files
.vscode/tasks.json

## Contract
提供 Run iFlow Extension (F5) 配置，加载 ${workspaceFolder} 与 dist/**/*.cjs。

## Invariants
启动前执行 preLaunchTask: npm: build，依赖 .vscode/tasks.json。