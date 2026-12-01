## Responsibility
提供 `npm: build` 与 `npm: watch` 两个 VS Code 任务。

## Coupled files
.vscode/launch.json, package.json

## Contract
build 执行 `npm run build`，problemMatcher 为 `$tsc`；watch 执行 `npm run webview:dev`，isBackground 为 true。

## Invariants
两个 label 固定；launch.json 的 preLaunchTask 依赖 `npm: build`。