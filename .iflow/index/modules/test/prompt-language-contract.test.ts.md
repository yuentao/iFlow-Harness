## Responsibility
校验用户可见提示模板均含语言约束，机器/输入模板不得进入白名单。

## Coupled files
prompts/index.js。

## Contract
使用 LANGUAGE_CONSTRAINT 正则与 USER_VISIBLE_PROMPT_TEMPLATES；逐个模板断言匹配。

## Invariants
MACHINE_ONLY_TEMPLATES 固定列表不得出现在白名单；正则覆盖多种等价措辞。