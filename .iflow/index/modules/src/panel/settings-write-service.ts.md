# src/panel/settings-write-service.ts

## Responsibility
负责 iflow.* 设置的读取、单键写入、未注册键暂存及重载后重放与失败提示。

## Coupled files
src/extension.ts、esbuild.mjs

## Contract
导出 SettingsWriteService 与 SettingsWriteServiceDeps（包含 getConfiguration、getGlobalState、sendToast）。

## Invariants
严禁导入 panel.ts；仅调用单键 ConfigurationTarget.Global 更新，失败提示保留真实错误详情。