# 模块 test/qq-login-messages.test.ts

- 路径: test/qq-login-messages.test.ts
- 符号数: 7

## Responsibility

- 由源文件 `test/qq-login-messages.test.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../shared/messages.js (test/qq-login-messages.test.ts:7)
- vitest (test/qq-login-messages.test.ts:1)

## Contract

### 关键导出

- AssertManagedSetupOnWebview | type | export type AssertManagedSetupOnWebview = Expect<
- AssertManagedStatusOnHost | type | export type AssertManagedStatusOnHost = Expect<
- AssertQrActionsOnWebview | type | export type AssertQrActionsOnWebview = Expect<
- AssertQrLoginQrOnHost | type | export type AssertQrLoginQrOnHost = Expect<
- AssertQrNotOnWebview | type | export type AssertQrNotOnWebview = Expect<Equal<Member<WebviewToHost, "qqLoginQr">, never>>;
- AssertSetupNotOnHost | type | export type AssertSetupNotOnHost = Expect<Equal<Member<HostToWebview, "qqManagedSetup">, never>>;
- AssertStatusNotOnWebview | type | export type AssertStatusNotOnWebview = Expect<Equal<Member<WebviewToHost, "qqManagedStatus">, never>>;

### 显著依赖

- ../shared/messages.js | test/qq-login-messages.test.ts:7
- vitest | test/qq-login-messages.test.ts:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `test/qq-login-messages.test.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
