## Responsibility
Defines shared UI message and block types for panel and super-agent flows.
## Coupled files
No confirmed repo-relative import paths in excerpt.
## Contract
Exports message/block UI types, MAX_TOOL_OUTPUT_DISPLAY_CHARS, and splitSystemPromptSections.
## Invariants
MAX_TOOL_OUTPUT_DISPLAY_CHARS is 64 * 1024; splitSystemPromptSections parses Context from blocks.