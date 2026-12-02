## Responsibility
回归测试 ```super-agent 委派围栏收栏解析，验证扫描结果不随分片方式漂移。
## Coupled files
导入 vitest 与 shared/super-agent.js 的 extractSuperActions、extractSuperDirectives、splitSuperDirectiveSegments。
## Contract
无导出；用 feedDirectives/feedActions 按 chunk 累积，覆盖二刀/三刀切分与动作通道。
## Invariants
end 不越过未解析合法围栏；任意切片下任务数、标题、顺序与一次性喂入一致；同块不重复派发。