# 模块 shared/turn-followup.ts

- 路径: shared/turn-followup.ts
- 符号数: 14

## Responsibility

- 由源文件 `shared/turn-followup.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../prompts/index.js (shared/turn-followup.ts:1)
- ./json-extract.js (shared/turn-followup.ts:2)
- ./session-state.js (shared/turn-followup.ts:3)

## Contract

### 关键导出

- FollowupInput | interface | export interface FollowupInput {
- FollowupMemoryInput | interface | export interface FollowupMemoryInput {
- FollowupNextStepsInput | interface | export interface FollowupNextStepsInput {
- FollowupPromptOptions | interface | export interface FollowupPromptOptions {
- FollowupResult | interface | export interface FollowupResult {
- FollowupTaskKind | type | export type FollowupTaskKind = "title" | "nextSteps" | "memory";
- FollowupTitleInput | interface | export interface FollowupTitleInput {
- FollowupTitleResolution | interface | export interface FollowupTitleResolution {
- TitleLanguageOutcome | type | export type TitleLanguageOutcome = "accept" | "retry-accepted" | "fallback";
- TitleLocale | type | export type TitleLocale = "zh-cn" | "zh-tw" | "ja" | "ko" | "ru" | "ar" | "en";
- buildFollowupPrompt | function | export function buildFollowupPrompt(input: FollowupInput, options: FollowupPromptOptions = {}): string {
- buildTitleRetryPrompt | function | export function buildTitleRetryPrompt(request: string, locale: TitleLocale): string {
- parseFollowupResponse | function | export function parseFollowupResponse(
- resolveFollowupTitle | function | export async function resolveFollowupTitle(

### 显著依赖

- ../prompts/index.js | shared/turn-followup.ts:1
- ./json-extract.js | shared/turn-followup.ts:2
- ./session-state.js | shared/turn-followup.ts:3

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/turn-followup.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
