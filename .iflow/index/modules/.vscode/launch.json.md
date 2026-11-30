## Responsibility
Defines the F5 extensionHost launch configuration for running the iFlow extension.
## Coupled files
`dist/`, `.vscode/tasks.json`, `package.json`.
## Contract
Launches extensionHost with workspaceFolder as extensionDevelopmentPath and runs npm: build first.
## Invariants
outFiles targets dist/; preLaunchTask is npm: build.