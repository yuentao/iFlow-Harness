## Responsibility
VS Code extension host launch configuration for F5 debugging.
## Coupled files
.vscode/tasks.json.
## Contract
Uses extensionDevelopmentPath=${workspaceFolder}; outFiles point to dist/**/*.cjs; preLaunchTask is npm: build.
## Invariants
Launch depends on the npm: build task defined in .vscode/tasks.json.