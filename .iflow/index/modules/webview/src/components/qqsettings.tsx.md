# 模块 webview/src/components/qqsettings.tsx

- 路径: webview/src/components/QqSettings.tsx
- 符号数: 8

## Responsibility

- 由源文件 `webview/src/components/QqSettings.tsx` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../../shared/messages (webview/src/components/QqSettings.tsx:21)
- ../../../shared/qq-access (webview/src/components/QqSettings.tsx:27)
- ../i18n (webview/src/components/QqSettings.tsx:28)
- ./ui (webview/src/components/QqSettings.tsx:48)
- lucide-react (webview/src/components/QqSettings.tsx:14)
- react (webview/src/components/QqSettings.tsx:1)

## Contract

### 关键导出

- QqLoginQr | type | export type QqLoginQr = Extract<HostToWebview, { type: "qqLoginQr" }>;
- QqManagedStatus | type | export type QqManagedStatus = Extract<HostToWebview, { type: "qqManagedStatus" }>;
- QqRemotePolicy | type | export type QqRemotePolicy = QqSettingsUi["remotePolicy"];
- QqResultDetail | type | export type QqResultDetail = QqSettingsUi["resultDetail"];
- QqSettings | function | export function QqSettings({
- QqSettingsProps | interface | export interface QqSettingsProps {
- QqSettingsValue | type | export type QqSettingsValue = QqSettingsUi;
- QrAction | type | export type QrAction = "startQrLogin" | "refreshQr" | "cancelQrLogin";

### 显著依赖

- ../../../shared/messages | webview/src/components/QqSettings.tsx:21
- ../../../shared/qq-access | webview/src/components/QqSettings.tsx:27
- ../i18n | webview/src/components/QqSettings.tsx:28
- ./ui | webview/src/components/QqSettings.tsx:48
- lucide-react | webview/src/components/QqSettings.tsx:14
- react | webview/src/components/QqSettings.tsx:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `webview/src/components/QqSettings.tsx` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
