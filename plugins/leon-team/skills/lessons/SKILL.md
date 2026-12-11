---
name: lessons
description: Use when a mistake or a trial taught something, or before new work, in a project whose chat got Leon's chat workflow text at its start. How to keep one short lessons file per project - make it in the first chat from the starter lessons, add, merge, archive and fix lessons, and keep its Top 10.
---
Use only if this chat got the chat workflow text at its start; otherwise stop.

# Lessons

A lesson is what a mistake or a trial taught. It is one line with a number, a date and a Source, so anyone can check where it came from.

The CLAUDE.md files (this project's and Leon's global one) win over this skill. Where one of them already has a rule for a step below, follow that rule. Example: write a STATE.md line the way this project's CLAUDE.md asks. This project's addendum lines come right after the chat workflow text. They may add rules for its lessons; follow those too.

## What counts as a lesson

- Yes: a mistake that happened, or what a trial showed. Example: "Outlook send-and-wait handles only item 0".
- No: a fact that changes, like a version id, a count or who sends. It stays in STATE.md.
- No: a lasting wish of Leon's, or a rule that is already in CLAUDE.md or another rules file of the project. Do not copy it here.
- Say what to reuse or do next time, not only what broke. Name the file, path, tool or setting that worked, so the next chat or agent starts from it. Weak: "Hands looked wrong on the first build." Strong: "Take finger shapes from tools/blender3d/hands.py; only the arm placement is new."

## Where the file lives

- The addendum lines name the file, for example "Lessons: LESSONS.md." If they name none, use `LESSONS.md` at the top of the project folder.
- The archive is `LESSONS-archive.md`, beside it.

## The layout (copy it exactly)

```
# <PROJECT NAME> - Lessons

How this file works (the rules are in CLAUDE.md, rules <n> to <m>):
- Read this before new work. Search LESSONS-archive.md too when the work touches an old topic.
- One lesson is one line: `- L<number> (<YYYY-MM-DD>) <the lesson>. Source: <where the detail is>.`
- The date is the day the lesson was learned or last changed.
- One or two lines each, at most about 300 characters. Point to the detail; do not copy it.
- About 60 lessons at most. Merge before adding. Extra lessons move to LESSONS-archive.md, never deleted. Tell Leon which moved.
- Numbers are never reused. The next number is the highest in this file or the archive, plus one.
- Top 10 holds the most important lessons. Each lesson is written once only: in Top 10 or under its topic, never both. A chat may swap one in or out if it tells Leon in the same reply.

## Top 10

- L14 (2026-11-26) ...

## <Topic 1>

- L08 (2026-11-16) ...

## <Topic 2>
...
```

Put the numbers of that CLAUDE.md's lessons rules in place of `<n>` and `<m>`. If it has no lessons rules yet, write `(the rules are in the leon-team:lessons skill)` instead, and tell Leon.

`LESSONS-archive.md` uses the same line format under two headings: `## Moved here (too many lessons)` and `## Retired (found wrong or out of date)`. A retired line ends with `Retired YYYY-MM-DD: <reason>.`

An example line: `- L07 (2026-11-25) GPU or CPU: measure first. The GPU draws frames and encodes drafts. The CPU encodes finals (smaller file). Source: docs/render-timings.md.`

## The first time (no file yet)

When the start text says there is no lessons file, make it at once, before any other work. Not in an unattended run: there, make no file; Leon's next chat makes it.

1. Make the file with the header of the layout above: the title and the "How this file works" lines.
2. Take the starter lessons that this project's addendum lines name (its "Starter lessons:" line). Check each one against its Source, then keep it, fix it, or leave it out.
   - Keep: copy it word for word, with the fixes the starter line names. Use the starter Top 10 and topic names. Write each Top 10 lesson once, under Top 10 only.
   - Fix: its Source changed, but the lesson still helps. Change the line to match the Source and set today's date.
   - Leave out: its Source no longer holds. Example: a lesson saying a test fails with the old token, once the token was replaced.
   - Each lesson keeps its number, even if that leaves a gap.
3. Write a STATE.md line that names the new file, how many starter lessons were taken, and which were left out.
4. Tell Leon in one line how many were taken, which were left out, and why. Example: "Lessons file made with 38 of the 40 starter lessons; left out L07 and L22, their sources changed."
5. No starter line in the addendum lines: make the file with the header and no lessons, write the STATE.md line, and tell Leon. Example: "Lessons file made with no lessons; this project has no starter lessons."
6. Do any other first-time step that the addendum lines or the project notes below name.

## Adding a lesson

1. Read the file again right before you add. Another chat may have added one.
2. Merge first. If a lesson already covers the same thing, change that line and set today's date. Example: a second alert loop goes into L05, not a new line.
3. Otherwise add a line under its topic, with the next free number, today's date and a Source. No Source, no lesson.
4. Right after saving, read the file once more. If your number now shows up twice (another chat saved at the same moment), give your line the next free number and save again.
5. In the STATE.md of the work it came from, write a dated line that names it. Example: "L41 added".
6. Then one line to Leon, for example "Saved as lesson L41: ...".

If two chats gave out the same number anyway, the later lesson takes the next free number, and its STATE line is corrected.

Agents read the lessons file before they start (their agent files say so) and end their report with a "Lesson for the main chat" line when they learned something. The main chat reads that line and adds or merges it here, the same day.

## Size and the Top 10

- About 60 lessons at most. Past 60, merge, or move the lesson that helps least into the archive under "Moved here (too many lessons)". Never delete one. Tell Leon which moved. Example: "Moved L09 to LESSONS-archive.md; the file had 61 lessons."
- Search the archive when work touches an old topic. If a moved lesson bites again, move it back and tell Leon. Example: L06 (a run stops at 40 minutes) matters again for a long run.
- The Top 10 holds the most important lessons. You may swap one in or out; tell Leon in the same reply. Example: L11 took the place of the dropped L10.

## When a lesson proves wrong

Fix it the same day:

1. Change the line, keep its number and set today's date. Or move it to the archive under "Retired (found wrong or out of date)", ending `Retired YYYY-MM-DD: <reason>.`
2. In STATE.md, write the old text, the new text and why.
3. Tell Leon in one line, for example "Lesson L08 changed: ... (was: ...)".

Example: QA found that the starter lesson L08 read as if `first()` always fails. It failed only when wired from an error output, so the line was changed.

- Rules win. CLAUDE.md, any other rules file of the project and Leon's decisions in STATE.md all beat a lesson. If a lesson disagrees with one, tell Leon. A lesson never makes a new rule on its own.
- A lesson about an outside tool (n8n, Microsoft Graph, a video tool) is checked on the web or in the live system before it decides something costly. If the tool changed, change the lesson.
- If the wrong lesson was already copied into other text, find each place by the lesson numbers in the STATE lines. Name each one, and give Leon the corrected words.

## Project notes

- A project may keep its lessons file somewhere else, for example as a note in a notes folder. Its addendum lines name the path, and any first-time step that file needs.
- A project whose lessons file goes to a public or shared place says so in its addendum lines. Then a lesson names no client and no person: name the workflow id or the STATE.md line instead.
- Unattended run (nobody answers, like a scheduled daily job): do the task and read the lessons, but make no lessons file, and write no lesson and no STATE line. Leon's next chat makes the file, and writes the lesson from a failed run.
