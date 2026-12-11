# workflow

`chat-workflow.md` is the text `hooks/workflow.js` gives a new chat (SessionStart) in a listed project. It is the one source of that text.

`projects.json` is the allow-list. It ships empty (`{}`). Your own list goes in `<home>\.claude\chat-workflow\projects.json`: when that file exists, the hook reads it and not this one, so a plugin update never touches your list. Entry shape: key = the project folder path (for example `"C:\\MY PROJECT"`; letter case, slash style and a trailing slash are ignored), value = `{"lessons": "<path relative to the project>", "add": ["<addendum line>", ...]}`. With no valid `lessons` path, `LESSONS.md` is used. `projects.example.json` shows two entries.

A listed project still gets nothing while `<home>\.claude\chat-workflow\OFF` exists, while `<project>\.claude\status-hooks\OFF` exists, or when `<project>\.claude\status-hooks.json` is missing.
