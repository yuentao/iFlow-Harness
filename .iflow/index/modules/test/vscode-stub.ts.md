## Responsibility
vscode 模块的测试替身：提供 l10n、Uri、workspace/window/env/commands 与配置读写记录。

## Coupled files
test/ 下的单测导入本 stub 以替代 vscode 运行时。

## Contract
导出 setConfigScopeValues、setConfigOverrides、enableConfigUpdateRecording、getConfigUpdates、setUnregisteredConfigKeys、setWorkspaceFolders、fireWorkspaceFoldersChanged、resetStubTerminals 等。

## Invariants
配置 key 自动补 iflow. 前缀；取值优先级 folder > workspace > global；reset* 清空记录状态。