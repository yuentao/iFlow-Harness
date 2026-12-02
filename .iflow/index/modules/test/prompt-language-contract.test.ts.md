# test/prompt-language-contract.test.ts

## Responsibility
校验 `prompts` 中所有用户可见模板都带有语言约束，并阻止机器专用模板进入白名单。

## Coupled files
`prompts/index.ts`

## Contract
导入 `USER_VISIBLE_LANGUAGE_RULE`、`USER_VISIBLE_PROMPT_TEMPLATES`、`loadPrompt`。用 `LANGUAGE_CONSTRAINT` 正则匹配每个模板。

## Invariants
`MACHINE_ONLY_TEMPLATES` 中的名字不得出现在 `USER_VISIBLE_PROMPT_TEMPLATES`。
