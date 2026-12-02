## Responsibility
回归测试：超流体模型下拉专用通道的 store 侧请求/回包配对语义。

## Coupled files
- `test/super-profile-models-store.test.ts`

## Contract
jsdom 环境。vi.hoisted 安装 acquireVsCodeApi 桩以捕获 webview→host 消息。覆盖自增 requestId 配对、迟到旧回包丢弃、Profile 指针变更作废旧列表、dev 预览 mock host 语义。

## Invariants
