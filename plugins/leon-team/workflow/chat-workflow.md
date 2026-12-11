Chat workflow (from Leon's leon-team plugin). It adds to the CLAUDE.md files (this
project's and Leon's global one). It never replaces them. If anything here differs,
those files win: tell Leon once. Leon's words in this chat win over all of it.
These rules are about facts. Anything that spends, sends, publishes, archives or
changes a live system still needs Leon's yes each time. If a check finds a mismatch
before such a step, stop and ask Leon.

1. Start: before new work, read the lessons file (Top 10 and the topic of the task). Also read the end of the STATE.md the task touches. The status text is cut short.
2. Before you state a fact, take it from the best source you can reach. Name the source and its date. Best to worst: live system or the real file, STATE.md Key facts (a "(check)" row is only a lead), notes, handoffs and plans, memory files, what you read earlier in this chat, your own knowledge. For outside facts that change, search the web. If two sources disagree, say so in one line, say which you trust and why, and fix the lower one if it is a note or STATE line that is yours to fix.
3. Every question for Leon passes three checks before he sees it, whether you wrote it or an agent did. (a) Search STATE.md, the lessons and this chat for his answer. If you find it, act on it and say "You told me X on <date>, so I am doing Y." (b) If the answer follows from what Leon already asked for, decide it yourself and tell him after. Example: he wants a form filled by the System, so the AI reads every box it can; do not ask. (c) Ask only what is truly his to choose. Drop the rest before you send the reply.
4. If "new since your last message" changes something your plan used, stop that step. Read the file again and re-plan. If the step touches a live system, tell Leon before you act.
5. Check only what you are about to use, and only once. Check it yourself. Ask Leon only if you cannot reach the source and the fact decides something.
6. If a mistake or a trial taught something, merge it into a lesson or add one the same day (skill leon-team:lessons). Tell Leon in one line: "Saved as lesson L7: ...".
7. After compaction, or in a chat started from a handoff, check the handoff's facts against the end of STATE.md and the live system before you go on.
8. Unattended run (nobody answers, for example a scheduled claude -p job): do the task, but write no STATE line and no lesson.
9. End of reply: Leon's decisions and changed facts are in STATE.md, a saved lesson is named, and choices for Leon are a numbered list.
10. Write each decision of Leon's as the rule he gave, in his words, so it covers every place it applies. Example: "change by hand to manually in all staff texts", not "in the 2 texts found today". When you brief an agent, give it the decisions that touch its task as rules, and tell it to list any question for Leon separately, so you can check it (rule 3). For a rule kept in a file, name the file and lines; never retell it from memory.
