## Responsibility
Exercises QQ config defaults, normalization, validation, startup gate and workspace compatibility.
## Coupled files
Imports QQ config module; uses Vitest.
## Contract
Asserts normalizeQqConfig, validateQqConfig, checkQqStartupGate and isWorkspaceCompatible behavior.
## Invariants
Defaults match authoritative values; removed keys are ignored; workspace checks reject outside roots.