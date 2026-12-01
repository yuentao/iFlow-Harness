## Responsibility
生成索引：忽略规则过滤、符号与依赖抽取、卡片路径校验、富化分批。

## Coupled files

## Contract
导出 INDEX_DIR、INDEX_MANIFEST、filterIndexFiles、extractSymbols、extractDependencies、parseIndexEnvelope。

## Invariants
卡片路径须经 validateIndexCardPath 校验。默认忽略 node_modules、.git、.iflow、dist、vendor、coverage。