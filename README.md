# CLK: Check, Learn, Keep

CLK is a plugin I built for Claude Code, an AI coding assistant. It gives every new chat three habits. It checks facts against the best source available and names that source. It learns from mistakes by writing each lesson down the same day. It keeps every decision in the project's notes so the next chat can find it.

I built it because each new chat started from nothing. Chats repeated old mistakes, confidently stated guesses as facts, asked questions I had already answered and lost decisions when a long chat was summarised. CLK fixes this by passing knowledge between chats. When a chat starts, it gets a short set of working rules plus the newest lessons and decisions that earlier chats recorded for that project. Information moves smoothly from one chat to the next, so work goes faster and less is repeated. Because each fact has to come from a named source instead of the AI's memory, this significantly cuts down on AI hallucinations and forgetfulness.

CLK also learns from experience. Whenever something works, or fails, the AI has the capability to perfectly recall those information treating it as a lesson with the date and where it came from. New lessons are merged with old ones and the most important are kept in a Top list. Old memory, notes and instruction files from the repository are updated real time as soon as new decision and data gets added by the user. Every new chat and every agent reads these lessons before it starts. That way proven methods get used again, known mistakes are avoided and the work keeps improving over time.

## Features

| | |
|---|---|
| **Claude Code plugin** | Packages everything below and installs with two commands. |
| **Start-of-chat hook** | A small script that runs whenever a chat starts, resumes or is summarised. It gives that chat the rules and the latest lessons. |
| **Workflow instructions** | 10 rules every chat follows, kept in one file. |
| **Lessons file** | One for each project. Each lesson is one line with a number, a date and its source, plus a Top 10 list of the most important ones. |
| **Project state file** | `STATE.md`, which records decisions and key facts. |
| **Lessons skill** | Tells the AI how to add, merge, archive and fix lessons. |
| **Team of 10 AI agents** | Specialists (designer, coder, QA, tester, approver and others) for building automations and apps. Each one reads the lessons before it starts and reports anything new it learned. |
| **Project list and switches** | Control which projects use it. |
| **Tests** | 28 automated tests for the hook. |

I designed it to be safe and simple to use. It only reads files and never connects to the internet. It is off unless a project is added to the list, it can be switched off at any time, and it can never stop a chat from starting. It uses Node.js's built-in tools and is published as open source under the MIT licence.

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

- The text talks to the AI about me ("Leon"), because that is who it works for. Change the name for your own use.
- The workflow text talks about `STATE.md`, "Key facts", a "(check)" row, a "status text" and "new since your last
  message". Those come from my status hooks, a separate tool that is not in this repo. Without it, a chat reads
  `STATE.md` itself, as rule 1 says.
- Rule 7 names a "handoff". That is a note one chat writes for the next one. My skill for it is not in this repo.
- The agents are written for my own work: n8n automations first, then apps and sites. Several name n8n tools.
- Built and tested on Windows 11 with Node 26. I have not run it on macOS or Linux. Two tests use Windows path forms
  and may fail there.

## Licence

MIT. See `LICENSE`.
