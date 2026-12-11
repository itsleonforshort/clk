# CLK: Check, Learn, Keep

A small Claude Code plugin that gives every new chat three habits:

- **Check.** Take each fact from the best source you can reach, and name the source and its date.
- **Learn.** When a mistake or a trial teaches something, write it down the same day as one line in a lessons file.
- **Keep.** Put each decision into the project's `STATE.md` in the same reply, so the next chat finds it.

I built it because my chats kept doing the same four things. They stated a guess as a fact. They made a mistake that an
earlier chat had already made. They asked me a question I had answered the week before. And after a long chat was
compacted, they lost a decision. Rules in `CLAUDE.md` helped, but a new chat did not know what the last chat had
learned. CLK is the part that carries that over.

This is my own setup, published as I use it. The text talks to the AI about me ("Leon"), because that is who it works
for. Change the name for your own use.

## What is in the box

| Part | File | What it does |
|---|---|---|
| Start-of-chat hook | `plugins/leon-team/hooks/workflow.js` | At the start of a chat, gives it the workflow text, the project's own extra lines, and one line about the lessons file |
| Workflow text | `plugins/leon-team/workflow/chat-workflow.md` | The 10 rules a chat follows. The one source of that text |
| Project list | `<home>/.claude/chat-workflow/projects.json` | The hook speaks only in folders listed here. The list inside the plugin ships empty |
| Lessons skill | `plugins/leon-team/skills/lessons/SKILL.md` | How to make, add, merge, archive and fix lessons |
| 10 sub agents | `plugins/leon-team/agents/` | My build team. Each one reads the lessons file before it starts. When its work taught something, it adds a "Lesson for the main chat" line to its report |
| Tests | `plugins/leon-team/tests/workflow.test.js` | 28 tests for the hook, with Node's built-in test runner |
| Example | `examples/` | A tiny project folder with a lessons file and a `STATE.md`, and the list entry for it |

## How it works

1. Claude Code starts a chat (new, resumed, cleared or compacted) and runs the hook.
2. The hook looks up the project folder in the project list. If it is not listed, it prints nothing.
3. If it is listed, it prints the workflow text, then the project's extra lines, then the lessons line.
4. The lessons line gives the count and the 3 newest lessons, so the chat sees what was learned last.
5. During the chat, the lessons skill says how to save a new lesson. The workflow text says when.

For the example project, with the entry in `examples/projects.json`, the end of what a chat gets is:

```
Lessons: LESSONS.md. This file goes to GitHub, so put no client names in it.

LESSONS.md has 4 lessons. Newest: L04 (2026-03-27) Judge a whole test run against a baseline run on the same PC. 3 tests fail here with any change. Rerun a one-off failure 3 times. Source: ST... L03 (2026-03-21) A patch made on Windows: convert the files to LF first, and lint the LF copies. CRLF copies give false lint warnings. Source: STATE.md, 21 Mar. L02 (2026-03-18) Check a claim by running it, not by reading it again. A second read of the same text found nothing; a dry run found 2 faults. Source: STATE....
```

## The lessons file

One file per project, `LESSONS.md`. One lesson is one line:

```
- L03 (2026-03-21) A patch made on Windows: convert the files to LF first, and lint the LF copies. CRLF copies give false lint warnings. Source: STATE.md, 21 Mar.
```

- Each lesson has a number, a date and a Source, so anyone can check where it came from. No Source, no lesson.
- A lesson says what to reuse or do next time, not only what broke.
- About 60 lessons at most. A chat merges before it adds.
- Extra lessons move to `LESSONS-archive.md`. Nothing is deleted.
- A Top 10 at the top holds the most important ones.
- A wrong lesson is fixed the same day, and the old text goes into `STATE.md`.

## Choices I made in the hook

- **It only reads.** It writes no file, opens no network connection and starts no other program.
- **It can never block a chat.** Every error is silent and the exit code is always 0. It prints one JSON object or nothing.
- **It is off by default.** A folder gets the text only when it is in the project list and has the file `.claude/status-hooks.json`. A subfolder of a listed project gets nothing.
- **Two off switches.** `<home>/.claude/chat-workflow/OFF` turns it off everywhere. `<project>/.claude/status-hooks/OFF` turns it off for one project.
- **Your list is not in the plugin.** When `<home>/.claude/chat-workflow/projects.json` exists, the hook reads that file and not the plugin's own list. A plugin update does not touch it, and it never ends up in git.
- **It never prints the project path.** Where a lesson names the folder, the output says "the project folder".
- **It takes out `system-reminder` tags**, also one that is split over two lines. A line in a lessons file cannot pass itself off as a system message.
- **It has a size cap of 4,500 characters.** The project's extra lines are cut first, then the lessons line. The workflow text is never cut.
- **It does not wait forever.** If the hook input never ends, it gives up after 1.5 seconds.

Each of these has a test, except "no network, no other program". For that one, look in the file. It loads only
`fs`, `os` and `path`.

## Try it

You need Claude Code and Node.js. The hook uses only Node's built-in modules.

1. In Claude Code, add this repo as a marketplace and install the plugin:

   ```
   /plugin marketplace add itsleonforshort/clk
   /plugin install leon-team@clk
   ```

2. In your project, make the file `.claude/status-hooks.json` with `{}` in it. This is the per-project switch.
3. Make the file `<home>/.claude/chat-workflow/projects.json` and list your project in it.
   `plugins/leon-team/workflow/projects.example.json` shows the shape.
4. Start a new chat in that project.
5. Ask the chat: "Quote the first line of your chat workflow." The answer should start with "Chat workflow". The text
   is added to what the chat knows. It is not shown on the screen.

To run the tests, clone the repo and run this from `plugins/leon-team`:

```
node --test "tests/*.test.js"
```

## Good to know

- The workflow text talks about `STATE.md`, "Key facts", a "(check)" row, a "status text" and "new since your last
  message". Those come from my status hooks, a separate tool that is not in this repo. Without it, a chat reads
  `STATE.md` itself, as rule 1 says.
- Rule 7 names a "handoff". That is a note one chat writes for the next one. My skill for it is not in this repo.
- The agents are written for my own work: n8n automations first, then apps and sites. Several name n8n tools.
- Built and tested on Windows 11 with Node 26. I have not run it on macOS or Linux. Two tests use Windows path forms
  and may fail there.

## Licence

MIT. See `LICENSE`.
