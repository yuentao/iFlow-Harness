# 模块 src/panel/qqbot-host.ts

- 路径: src/panel/qqbot-host.ts
- 符号数: 25

## Responsibility

- 由源文件 `src/panel/qqbot-host.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages.js (src/panel/qqbot-host.ts:24)
- ../qq/adapter/types.js (src/panel/qqbot-host.ts:25)
- ../qq/config.js (src/panel/qqbot-host.ts:26)
- ../qq/qqbot/adapter.js (src/panel/qqbot-host.ts:27)
- ../qq/qqbot/bind.js (src/panel/qqbot-host.ts:33)
- ../qq/qqbot/protocol-client.js (src/panel/qqbot-host.ts:34)
- ../qq/qqbot/qr-png.js (src/panel/qqbot-host.ts:23)
- ../qq/qqbot/ws-transport.js (src/panel/qqbot-host.ts:36)
- ../qq/service.js (src/panel/qqbot-host.ts:37)
- ../qq/translate.js (src/panel/qqbot-host.ts:38)
- vscode (src/panel/qqbot-host.ts:22)

## Contract

### 关键导出

- ManagedStatusMessage | type | export type ManagedStatusMessage = Extract<HostToWebview, { type: "qqManagedStatus" }>;
- QQBOT_APP_ID_SECRET_KEY | const | export const QQBOT_APP_ID_SECRET_KEY = "iflow.qq.app-id";
- QQBOT_USER_OPENID_SECRET_KEY | const | export const QQBOT_USER_OPENID_SECRET_KEY = "iflow.qq.user-openid";
- QqBotAdapterFactoryDeps | interface | export interface QqBotAdapterFactoryDeps {
- QqBotAdapterLike | type | export type QqBotAdapterLike = QqBotAdapter;
- QqBotBindRuntime | interface | export interface QqBotBindRuntime {
- QqBotBindRuntimeDeps | interface | export interface QqBotBindRuntimeDeps {
- QqBotCredentialIo | interface | export interface QqBotCredentialIo {
- QqBotStoredCredentials | interface | export interface QqBotStoredCredentials {
- QqChannelDispatch | type | export type QqChannelDispatch = { kind: "qqbot"; adapter: QqBotAdapter };
- QqChannelDispatchDeps | interface | export interface QqChannelDispatchDeps {
- QrLoginMessage | type | export type QrLoginMessage = Extract<HostToWebview, { type: "qqLoginQr" }>;
- buildClearedQrMessage | function | export function buildClearedQrMessage(now: number): QrLoginMessage {
- buildConfirmedQrMessage | function | export function buildConfirmedQrMessage(): QrLoginMessage {
- createQqBotBindRuntime | function | export function createQqBotBindRuntime(deps: QqBotBindRuntimeDeps = {}): QqBotBindRuntime {
- createQqChannelDispatch | function | export function createQqChannelDispatch(
- deliverViaQqBotAdapter | function | export async function deliverViaQqBotAdapter(
- qrFailureMessage | function | export function qrFailureMessage(message: string): ManagedStatusMessage {
- qrProgressMessage | function | export function qrProgressMessage(phase: QrProgressPhase): ManagedStatusMessage {
- qrReadyMessage | function | export function qrReadyMessage(dataUrl: string, expiresAt: number): QrLoginMessage {
- readQqBotCredentials | function | export async function readQqBotCredentials(
- renderQrPng | function | export async function renderQrPng(url: string): Promise<string> {
- sanitizeQrLoginMessage | function | export function sanitizeQrLoginMessage(msg: QrLoginMessage): QrLoginMessage {
- storeQqBotCredentials | function | export async function storeQqBotCredentials(
- toManagedStatusMessage | function | export function toManagedStatusMessage(

### 显著依赖

- ../../shared/messages.js | src/panel/qqbot-host.ts:24
- ../qq/adapter/types.js | src/panel/qqbot-host.ts:25
- ../qq/config.js | src/panel/qqbot-host.ts:26
- ../qq/qqbot/adapter.js | src/panel/qqbot-host.ts:27
- ../qq/qqbot/bind.js | src/panel/qqbot-host.ts:33
- ../qq/qqbot/protocol-client.js | src/panel/qqbot-host.ts:34
- ../qq/qqbot/qr-png.js | src/panel/qqbot-host.ts:23
- ../qq/qqbot/ws-transport.js | src/panel/qqbot-host.ts:36
- ../qq/service.js | src/panel/qqbot-host.ts:37
- ../qq/translate.js | src/panel/qqbot-host.ts:38
- vscode | src/panel/qqbot-host.ts:22

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/qqbot-host.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
