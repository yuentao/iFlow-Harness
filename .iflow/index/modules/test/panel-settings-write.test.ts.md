## Responsibility
回归锁定效率档位与定期整理记忆两个设置写入落盘到用户设置且不走失败分支。

## Coupled files
- `src/panel/panel.ts`
- `package.json`

## Contract
从 package.json 读取 configuration.properties 作为 schema，用与 VSCode 一致的假配置驱动面板的 setHostSettings 消息。

## Invariants
面板写出的每个键都必须在 package.json 声明；未注册键一律拒绝写入；写入落到 Global 目标。
