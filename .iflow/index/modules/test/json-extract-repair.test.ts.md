## Responsibility
Pins every repair shape `digObjectDetailed` must salvage from malformed LLM replies.

## Coupled files

## Contract
Calls `digObjectDetailed` and `digObject` on truncated, fenced, prose-wrapped and single-quoted inputs. Asserts `ok`, `value` and `repairs` tags such as `truncation-closed`, `fence-stripped`, `prose-trimmed`, `trailing-comma-removed`, `single-quotes-normalized`.

## Invariants
Truncation mid-string is repaired. Trailing commas outside strings are removed. `digObject` agrees with `digObjectDetailed.value`.