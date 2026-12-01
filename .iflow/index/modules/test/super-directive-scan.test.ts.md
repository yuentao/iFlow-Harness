## Responsibility
回归委派/动作围栏的收栏解析，验证任意分片下 end 不越过合法围栏。
## Coupled files
`shared/super-agent.js`
## Contract
逐字符、两路、三路切分驱动 extractSuperDirectives/extractSuperActions/splitSuperDirectiveSegments。
## Invariants
同一段文本任意切片结果与一次性喂入一致；同一块不派发两次；end 不越过未解析合法围栏。