## Responsibility
从混杂文本中定位并修复 JSON 对象。

## Coupled files
摘录中未见 import。

## Contract
导出 digObjectDetailed、digObject 及 JsonRepair、DigObjectResult 类型。

## Invariants
依次尝试去代码围栏、单引号归一、去尾逗号、截断补全；最终失败返回 null。