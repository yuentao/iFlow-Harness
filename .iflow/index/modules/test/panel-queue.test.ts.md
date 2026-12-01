## Responsibility
面板提示词队列单测：排队发送、子会话状态回报、取消与停止路径、快照回填与提示去重。

## Coupled files
依赖 `src/panel/panel.js` 的 ChatPanel 及其内部 handleWebviewMessage、postToWebview、sendPrompt；用例使用 os.tmpdir 下的临时 storageDir。

## Contract
以 sendPrompt 消息驱动，断言 store 的 queue 与 blocks 状态、toast 内容以及 prompt 调用的次数与文本。

## Invariants
postToWebview 被打桩；storageDir 清理容忍 ENOTEMPTY、EEXIST、EBUSY、EPERM 错误码。