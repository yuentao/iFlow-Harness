# 模块 src/qq/qqbot/protocol.ts

- 路径: src/qq/qqbot/protocol.ts
- 符号数: 28

## Responsibility

- 由源文件 `src/qq/qqbot/protocol.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../adapter/types.js (src/qq/qqbot/protocol.ts:24)

## Contract

### 关键导出

- DEFAULT_QQBOT_GATEWAY_URL | const | export const DEFAULT_QQBOT_GATEWAY_URL = "wss://api.sgroup.qq.com/websocket";
- QQBOT_ACCESS_TOKEN_ENDPOINT | const | export const QQBOT_ACCESS_TOKEN_ENDPOINT = "https://api.bot.qq.com/app/getAppAccessToken";
- QQBOT_FILE_INFO_FIELD | const | export const QQBOT_FILE_INFO_FIELD = "file";
- QQBOT_FILE_MSG_TYPE | const | export const QQBOT_FILE_MSG_TYPE = 3;
- QQBOT_IMAGE_INFO_FIELD | const | export const QQBOT_IMAGE_INFO_FIELD = "image";
- QQBOT_IMAGE_MSG_TYPE | const | export const QQBOT_IMAGE_MSG_TYPE = 2;
- QQBOT_OPENAPI_BASE | const | export const QQBOT_OPENAPI_BASE = "https://api.sgroup.qq.com";
- QQBOT_UPLOAD_BOUNDARY | const | export const QQBOT_UPLOAD_BOUNDARY = "----iflow-qqbot-upload-boundary";
- QQBOT_UPLOAD_ENDPOINT | const | export const QQBOT_UPLOAD_ENDPOINT = "https://api.sgroup.qq.com/v2/files/upload";
- QQBOT_UPLOAD_FILE_FIELD | const | export const QQBOT_UPLOAD_FILE_FIELD = "file";
- QqBotAccessToken | interface | export interface QqBotAccessToken {
- QqBotRequestSpec | interface | export interface QqBotRequestSpec {
- QqBotRichMediaBodyConfig | interface | export interface QqBotRichMediaBodyConfig {
- QqBotRichMediaKind | type | export type QqBotRichMediaKind = "image" | "file";
- QqBotUploadConfig | interface | export interface QqBotUploadConfig {
- QqBotUploadRequestSpec | interface | export interface QqBotUploadRequestSpec {
- buildAccessTokenRequest | function | export function buildAccessTokenRequest(appId: string, secret: string): QqBotRequestSpec {
- buildAuthHeaders | function | export function buildAuthHeaders(token: string): Record<string, string> {
- buildSendGroupMsg | function | export function buildSendGroupMsg(
- buildSendPrivateMsg | function | export function buildSendPrivateMsg(
- buildSendWithFileInfo | function | export function buildSendWithFileInfo(
- buildUploadRequest | function | export function buildUploadRequest(
- cleanQqBotContent | function | export function cleanQqBotContent(content: unknown): string {
- describeAccessTokenFailure | function | export function describeAccessTokenFailure(raw: unknown): string | undefined {
- guessQqBotContentType | function | export function guessQqBotContentType(fileName: string): string {
- normalizeQqBotEvent | function | export function normalizeQqBotEvent(raw: unknown): InboundMessage | null {
- parseAccessTokenResponse | function | export function parseAccessTokenResponse(raw: unknown): QqBotAccessToken | null {
- parseUploadResponse | function | export function parseUploadResponse(raw: unknown): string | undefined {

### 显著依赖

- ../adapter/types.js | src/qq/qqbot/protocol.ts:24

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/qq/qqbot/protocol.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
