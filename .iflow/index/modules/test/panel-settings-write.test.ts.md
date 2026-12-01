## Responsibility
回归测试：面板设置写入 efficiencyMode 与 memoryMaintenanceEnabled 不因未注册 schema 失败。
## Coupled files
src/panel/panel.js, test/vscode-stub.js, package.json
## Contract
模拟 VSCode 配置校验；断言写入 Global、每个键在 package.json 声明、失败分支不触发。
## Invariants
未声明键拒绝写入；成功写入用户设置；失败提示仅在环境错误出现。