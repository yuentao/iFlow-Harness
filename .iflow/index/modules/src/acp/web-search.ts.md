# 模块 src/acp/web-search.ts

- 路径: src/acp/web-search.ts
- 符号数: 7

## Responsibility

- 由源文件 `src/acp/web-search.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/context-source.js (src/acp/web-search.ts:3)
- node:http (src/acp/web-search.ts:1)
- node:https (src/acp/web-search.ts:2)

## Contract

### 关键导出

- WebSearchHit | interface | export interface WebSearchHit {
- WebSearchOptions | interface | export interface WebSearchOptions {
- decodeHtmlEntities | function | export function decodeHtmlEntities(text: string): string {
- fetchPageText | function | export async function fetchPageText(
- parseBingResults | function | export function parseBingResults(html: string, limit = DEFAULT_LIMIT, snippetChars = DEFAULT_SNIPPET_CHARS): WebSearc...
- parseDdgResults | function | export function parseDdgResults(html: string, limit = DEFAULT_LIMIT, snippetChars = DEFAULT_SNIPPET_CHARS): WebSearch...
- searchWeb | function | export async function searchWeb(query: string, opts: WebSearchOptions = {}): Promise<WebSearchHit[]> {

### 显著依赖

- ../../shared/context-source.js | src/acp/web-search.ts:3
- node:http | src/acp/web-search.ts:1
- node:https | src/acp/web-search.ts:2

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/acp/web-search.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
