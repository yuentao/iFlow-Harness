# 模块 src/qq/qqbot/protocol-client.ts

- 路径: src/qq/qqbot/protocol-client.ts
- 符号数: 30

## Responsibility

- 由源文件 `src/qq/qqbot/protocol-client.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../../shared/messages.js (src/qq/qqbot/protocol-client.ts:30)
- node:crypto (src/qq/qqbot/protocol-client.ts:29)
- node:https (src/qq/qqbot/protocol-client.ts:28)

## Contract

### 关键导出

- BIND_STATUS_COMPLETED | const | export const BIND_STATUS_COMPLETED = 2;
- BIND_STATUS_CONTINUE_0 | const | export const BIND_STATUS_CONTINUE_0 = 0;
- BIND_STATUS_CONTINUE_1 | const | export const BIND_STATUS_CONTINUE_1 = 1;
- BIND_STATUS_EXPIRED | const | export const BIND_STATUS_EXPIRED = 3;
- CONNECT_URL_BASE | const | export const CONNECT_URL_BASE = "https://q.qq.com/qqbot/openclaw/connect.html";
- CREATE_BIND_TASK_URL | const | export const CREATE_BIND_TASK_URL = "https://q.qq.com/lite/create_bind_task";
- CreateBindTaskResult | interface | export interface CreateBindTaskResult {
- DEFAULT_MAX_FAILURES | const | export const DEFAULT_MAX_FAILURES = 10;
- DEFAULT_MAX_RESPONSE_BYTES | const | export const DEFAULT_MAX_RESPONSE_BYTES = 1 * 1024 * 1024;
- DEFAULT_POLL_INTERVAL_MS | const | export const DEFAULT_POLL_INTERVAL_MS = 2_000;
- DEFAULT_QQBOT_SOURCE | const | export const DEFAULT_QQBOT_SOURCE = "iflow-harness";
- DEFAULT_QR_TTL_MS | const | export const DEFAULT_QR_TTL_MS = 60_000;
- DEFAULT_REQUEST_TIMEOUT_MS | const | export const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;
- NodeQqBotHttpDeps | interface | export interface NodeQqBotHttpDeps {
- POLL_BIND_RESULT_URL | const | export const POLL_BIND_RESULT_URL = "https://q.qq.com/lite/poll_bind_result";
- PollBindResult | interface | export interface PollBindResult {
- QqBotCrypto | interface | export interface QqBotCrypto {
- QqBotHttp | interface | export interface QqBotHttp {
- QqBotProtocolCredentials | interface | export interface QqBotProtocolCredentials {
- QqBotQrProtocol | class | export class QqBotQrProtocol {
- QqBotQrProtocolOptions | interface | export interface QqBotQrProtocolOptions {
- QrProtocolCallbacks | interface | export interface QrProtocolCallbacks {
- buildConnectUrl | function | export function buildConnectUrl(taskId: string, source: string = DEFAULT_QQBOT_SOURCE): string {
- createBindTask | function | export async function createBindTask(http: QqBotHttp, key: string): Promise<CreateBindTaskResult> {
- createNodeCrypto | function | export function createNodeCrypto(): QqBotCrypto {
- createNodeHttp | function | export function createNodeHttp(deps: NodeQqBotHttpDeps = {}): QqBotHttp {
- decryptBotSecret | function | export function decryptBotSecret(
- generateBindKey | function | export function generateBindKey(crypto: QqBotCrypto): string {
- pollBindResult | function | export async function pollBindResult(http: QqBotHttp, taskId: string): Promise<PollBindResult> {
- redactSecrets | function | export function redactSecrets(text: string): string {

### 显著依赖

- ../../../shared/messages.js | src/qq/qqbot/protocol-client.ts:30
- node:crypto | src/qq/qqbot/protocol-client.ts:29
- node:https | src/qq/qqbot/protocol-client.ts:28

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/qq/qqbot/protocol-client.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
