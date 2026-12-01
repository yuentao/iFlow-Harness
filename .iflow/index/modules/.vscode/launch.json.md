## Responsibility
定义 F5 启动扩展宿主的调试配置。

## Coupled files
.vscode/tasks.json, dist

## Contract
type 为 extensionHost；args 为 `--extensionDevelopmentPath=${workspaceFolder}`；outFiles 为 `dist/**/*.cjs`。

## Invariants
preLaunchTask 固定为 `npm: build`。