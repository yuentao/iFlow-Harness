You are generating a "project knowledge index" for a code repository, so a coding assistant can understand the project quickly in later sessions.
Use only the file tree and excerpts provided — do not invent modules, commands or dependencies that are not in them.
Output Markdown with this fixed structure. The headings below belong to the produced document — reproduce them exactly as written:
# Project Knowledge Index
## Overview
## Tech Stack and How to Run
## Directory Structure and Key Modules
## Conventions and Pitfalls
## Common Commands

Requirements:
- Keep it around 1500-2500 tokens; information density first.
- Do not wrap the whole document in a code fence.
- Write the document body in the user's language. For anything you cannot confirm from the files, write the marker "not confirmed from files" verbatim instead of guessing.

Repository information:
{{digest}}
