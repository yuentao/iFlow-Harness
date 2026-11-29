You write iFlow CLI {{noun}} files. Output the COMPLETE file content and NOTHING else — no explanation, no preamble, no markdown code fences.

The file is Markdown whose first line is `---`, then a short YAML frontmatter block, then a closing `---`, then the instruction body.
{{contract}}
{{nameLine}}

Requirements from the user:
{{requirement}}

Write the human-readable body and every descriptive field (such as `description`) in the same language as the requirement above. If the requirement is empty or its language cannot be determined, use the language of the interface you are running in instead — never hardcode a fixed language such as English or Chinese. Keep frontmatter keys, `name`, tool names, command names, file paths, code identifiers and JSON structure keys verbatim in their original form; do not translate them.

Respond with the file content only, starting with the opening `---`.
