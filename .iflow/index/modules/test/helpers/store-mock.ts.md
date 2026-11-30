# 模块 test/helpers/store-mock.ts

- 路径: test/helpers/store-mock.ts
- 符号数: 12

## Responsibility

- 由源文件 `test/helpers/store-mock.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages (test/helpers/store-mock.ts:60)
- ../../webview/src/store (test/helpers/store-mock.ts:63)
- ./helpers/store-mock (test/helpers/store-mock.ts:37)
- vitest (test/helpers/store-mock.ts:54)

## Contract

### 关键导出

- ActionMock | type | export type ActionMock = ReturnType<typeof vi.fn>;
- ChatStoreActionKey | type | export type ChatStoreActionKey = {
- ChatStoreShape | type | export type ChatStoreShape = ReturnType<typeof realUseChat.getState>;
- ChatStoreViewKey | type | export type ChatStoreViewKey = Exclude<keyof ChatStoreShape, ChatStoreActionKey>;
- DEFAULT_HOST_SETTINGS | const | export const DEFAULT_HOST_SETTINGS: HostSettingsUi = {
- StoreActions | type | export type StoreActions = {
- StoreMock | interface | export interface StoreMock {
- StoreMockOverrides | type | export type StoreMockOverrides = Omit<Partial<StoreMockState>, "hostSettings" | "state"> & {
- StoreMockState | type | export type StoreMockState = StoreViews & StoreActions;
- StoreViews | type | export type StoreViews = {
- UseChatMock | interface | export interface UseChatMock {
- createStoreMock | function | export function createStoreMock(overrides: StoreMockOverrides = {}): StoreMock {

### 显著依赖

- ../../shared/messages | test/helpers/store-mock.ts:60
- ../../webview/src/store | test/helpers/store-mock.ts:63
- ./helpers/store-mock | test/helpers/store-mock.ts:37
- vitest | test/helpers/store-mock.ts:54

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `test/helpers/store-mock.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
