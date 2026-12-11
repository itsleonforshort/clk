# EXAMPLE PROJECT - Lessons

How this file works (the rules are in the leon-team:lessons skill):
- Read this before new work. Search LESSONS-archive.md too when the work touches an old topic.
- One lesson is one line: `- L<number> (<YYYY-MM-DD>) <the lesson>. Source: <where the detail is>.`
- The date is the day the lesson was learned or last changed.
- One or two lines each, at most about 300 characters. Point to the detail; do not copy it.
- About 60 lessons at most. Merge before adding. Extra lessons move to LESSONS-archive.md, never deleted. Tell Leon which moved.
- Numbers are never reused. The next number is the highest in this file or the archive, plus one.
- Top 10 holds the most important lessons. Each lesson is written once only: in Top 10 or under its topic, never both. A chat may swap one in or out if it tells Leon in the same reply.

## Top 10

- L02 (2026-03-18) Check a claim by running it, not by reading it again. A second read of the same text found nothing; a dry run found 2 faults. Source: STATE.md, 18 Mar.
- L01 (2026-03-12) Run date -u before you quote a time. A guess was 30 minutes off. Source: STATE.md, 12 Mar.

## Tools

- L04 (2026-03-27) Judge a whole test run against a baseline run on the same PC. 3 tests fail here with any change. Rerun a one-off failure 3 times. Source: STATE.md, 27 Mar.
- L03 (2026-03-21) A patch made on Windows: convert the files to LF first, and lint the LF copies. CRLF copies give false lint warnings. Source: STATE.md, 21 Mar.
