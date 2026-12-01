## Responsibility
配置 VS Code 扩展宿主 F5 调试入口。
## Coupled files
.vscode/tasks.json
## Contract
extensionHost 以当前工作区为 extensionDevelopmentPath，outFiles 指向 dist。
## Invariants
preLaunchTask 为 npm: build。