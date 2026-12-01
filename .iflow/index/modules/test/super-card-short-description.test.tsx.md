## Responsibility
jsdom 回归：子会话卡片短描述。
## Coupled files
shared/super-agent；webview/src/components/SuperAgentBoard
## Contract
卡片显示委派时一句话短描述；超长 task 截断；长任务可展开查看全文。
## Invariants
不把 progress 长文本平铺；shortSuperSessionDescription 负责截断。