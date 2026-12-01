## Responsibility
回归委派围栏收栏解析的分片无关性。在每字符切分下验证派发任务数、标题与顺序稳定。
## Coupled files
依赖 shared/super-agent.js 的 extractSuperDirectives、extractSuperActions、splitSuperDirectiveSegments。
## Contract
按 panel.ts 扫描器方式逐 chunk 追加文本并用返回 end 更新消费偏移。
## Invariants
end 不能越过未解析合法围栏。任意切片结果与一次性喂入一致。同一块不派发两次。