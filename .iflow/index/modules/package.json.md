## Responsibility
VS Code 扩展清单：名称 iflow-harness、版本 3.14.0、入口 ./dist/extension.cjs、命令与配置贡献点。

## Coupled files
package-lock.json
package.nls.json
package.nls.zh-cn.json
media/icon.png
media/iflow-title.svg

## Contract
activationEvents 为 onStartupFinished；chatParticipants id 为 iflow.agent；engines.vscode 为 ^1.90.0。

## Invariants
显示文案用 %key% 占位，须由 nls 文件提供同名键；图标位于 media/。