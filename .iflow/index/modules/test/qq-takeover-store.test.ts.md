## Responsibility
验证 webview store 对 qqTakeoverState 消息的处理；只改 remoteTakeover 内存态，不持久化。
## Coupled files
webview/src/store。
## Contract
使用 useChat.getState().applyHostMessage；连续 active 真/假翻转 remoteTakeover。
## Invariants
使用 jsdom；不 mock store；快照不写入 remoteTakeover。