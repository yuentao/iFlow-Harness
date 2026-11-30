# 模块 src/acp/auth.ts

- 路径: src/acp/auth.ts
- 符号数: 17

## Responsibility

- 由源文件 `src/acp/auth.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages.js (src/acp/auth.ts:19)
- ../../shared/url.js (src/acp/auth.ts:20)

## Contract

### 关键导出

- ACTIVE_PROFILE_KEY | const | export const ACTIVE_PROFILE_KEY = "iflow.active-profile";
- AUTH_SECRET_KEY | const | export const AUTH_SECRET_KEY = "iflow.openai-compatible";
- OpenAiCompatCredentials | interface | export interface OpenAiCompatCredentials {
- PROFILES_SECRET_KEY | const | export const PROFILES_SECRET_KEY = "iflow.profiles";
- ProfileMap | type | export type ProfileMap = Record<string, StoredProfile>;
- SecretStore | interface | export interface SecretStore {
- StoredProfile | interface | export interface StoredProfile {
- ValidateResult | type | export type ValidateResult =
- clearCredentials | function | export async function clearCredentials(secrets: SecretStore): Promise<void> {
- getActiveProfileName | function | export async function getActiveProfileName(secrets: SecretStore): Promise<string | null> {
- loadCredentials | function | export async function loadCredentials(secrets: SecretStore): Promise<OpenAiCompatCredentials | null> {
- loadProfiles | function | export async function loadProfiles(secrets: SecretStore): Promise<ProfileMap> {
- maskKey | function | export function maskKey(apiKey: string): string {
- saveCredentials | function | export async function saveCredentials(secrets: SecretStore, creds: OpenAiCompatCredentials): Promise<void> {
- saveProfiles | function | export async function saveProfiles(secrets: SecretStore, profiles: ProfileMap): Promise<void> {
- setActiveProfileName | function | export async function setActiveProfileName(secrets: SecretStore, name: string): Promise<void> {
- validateCredentials | function | export function validateCredentials(input: {

### 显著依赖

- ../../shared/messages.js | src/acp/auth.ts:19
- ../../shared/url.js | src/acp/auth.ts:20

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/acp/auth.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
