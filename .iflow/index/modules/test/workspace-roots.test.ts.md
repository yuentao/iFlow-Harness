## Responsibility
测试多仓库根列表的 realpath 去重、稳定排序、别名、@ 提及重写与投影三态。

## Coupled files
导入 src/panel/workspace-roots.js；使用 node:fs、node:os、node:path。

## Contract
通过注入 realpath 覆盖 collectWorkspaceRoots、aliasForRootPath、buildAddDirs、normalizeSelection、rewriteRootMentions。

## Invariants
第一个工作区文件夹保持在最前；realpath 失败回退词法路径；重复别名追加序号。