title: "title": session title, a string
nextSteps: "nextSteps": next-step candidates, an array of strings
memory: "facts": memory candidates, an array of objects each shaped {"text","scope":"global|project","category":"preference|convention|decision|gotcha|other","confidence":0.0,"action":"add|update","targetId":"<existing-memory id>"}. Omit action (or use "add") for a new fact; for "update", text is the complete replacement for the existing entry whose [id] is given in targetId (required).
