# test/qq-answer-forward.test.ts

## Responsibility
以内存 `QqTaskStore` 夹具测试 `QqService` 的问题通知、回答回填与端口降级。

## Coupled files
`src/qq/adapter/types.ts`
`src/qq/config.ts`
`src/qq/panel-host.ts`
`src/qq/service.ts`
`src/qq/store.ts`
`shared/qq-task.ts`

## Contract
构造 `QqService` 与 `QqServiceHost`，捕获 `delivered`、`answered` 与主答案调用，校验 `formatQqQuestionNotice` 文本。

## Invariants
无回答端口或抛错时任务仍继续。问题超时按配置处理。远程与主通道各自仅回填一次答案。
