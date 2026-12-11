#!/usr/bin/env node
/* leon-team plugin - hooks/workflow.js
 *
 * The design notes this file names (design-chat-workflow.md, humanizer-chat-workflow.md, integrator-chat-workflow.md,
 * design-lessons.md) are kept outside this repo.
 *
 * The SessionStart hook (hooks/hooks.json, no matcher: startup, resume, clear, compact and fork). In a project listed in
 * workflow/projects.json it gives the chat the chat workflow text (workflow/chat-workflow.md), the project's addendum
 * lines and the lessons line(s), as {"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"..."}}.
 *
 * Rules:
 *   - Reads only. Writes no file anywhere. No network, no child process.
 *   - stdout gets one JSON object and a line end, or nothing at all. Every error is silent. Exit code 0 always.
 *   - The project list is <home>\.claude\chat-workflow\projects.json when that file exists, else workflow/projects.json
 *     in this plugin. The two are never merged. A list in the home folder survives a plugin update and is never in git.
 *   - Silent when: the global switch <home>\.claude\chat-workflow\OFF exists; the project folder is empty, not an
 *     absolute path or not a folder; it is not a key of projects.json (letter case, slash style and a trailing slash
 *     ignored) or its value is not an object; <project>\.claude\status-hooks.json is missing; or
 *     <project>\.claude\status-hooks\OFF exists.
 *   - The project folder comes from CLAUDE_PROJECT_DIR, else from "cwd" in the hook input (stdin, read with a short
 *     timeout). It is never printed: where a lesson or an addendum line names it, the output says "the project folder"
 *     instead ("." when a path inside it follows).
 *   - At most 4,500 characters in total. Addendum lines are cut first (the last one first), then the lessons lines. The
 *     workflow text is never cut: if it alone were over the cap, it would be given whole and alone.
 *   - No system-reminder tag ever reaches the output (integrator-chat-workflow.md change 6). Each piece is cleaned, and
 *     the joined text is cleaned once more, so a tag split over two lessons or two addendum lines is taken out too.
 *   - The only environment value this file reads is CLAUDE_PROJECT_DIR. os.homedir() (for the global switch) also reads
 *     one: USERPROFILE on Windows, HOME elsewhere. No environment value is ever printed.
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const CAP = 4500; // characters of the whole text (design 4.3 step 5). Was 3500 until 2026-12-11: the workflow text
// (about 2,980) plus the lessons line left no room, so every project's addendum lines were silently cut.
const LESSON_MAX = 160; // characters of each newest lesson in the lessons line (design 4.3 step 4)
const LESSONS_WARN = 60; // more lessons than this adds the warning line
const NEWEST = 3; // lessons named in the lessons line
const STDIN_WAIT_MS = 1500; // stop waiting for the hook input after this long (the hook timeout is 5 s)
const STDIN_MAX = 1024 * 1024; // bytes of hook input read at most
const DEFAULT_LESSONS = 'LESSONS.md';
const PLUGIN_ROOT = path.resolve(__dirname, '..');
/** A lesson line (design-lessons.md 2.1 and 2.3): "- L<n> (<YYYY-MM-DD>[, no paste]) <text>". */
const LESSON_LINE = /^- L(\d+) \((\d{4}-\d{2}-\d{2})(, no paste)?\) (.+)$/;
const TAG = /<\s*\/?\s*system-reminder\b[^>]*>/gi;

/** The lessons words of humanizer-chat-workflow.md part 3. `none` is the v2 line (Leon, 27 Nov 2026: the file is
 *  made in the first chat, from the project's starter lessons, not after the first mistake). */
const WORDS = {
  count: (file, n) => file + ' has ' + n + (n === 1 ? ' lesson.' : ' lessons.'),
  newest: 'Newest:',
  over: 'Over 60 lessons: merge or move some to LESSONS-archive.md.',
  none: "No lessons file yet. Make it now, before other work, from this project's starter lessons (leon-team:lessons skill). Not in an unattended run.",
};

const isObj = (x) => x != null && typeof x === 'object' && !Array.isArray(x);
const isText = (x) => typeof x === 'string' && x.trim() !== '';

/** The real global switch file: <home>\.claude\chat-workflow\OFF (design 8 risk 8). */
function globalOffFile() {
  return path.join(os.homedir(), '.claude', 'chat-workflow', 'OFF');
}

/** The user's own project list: <home>\.claude\chat-workflow\projects.json. */
function homeProjectsFile() {
  return path.join(os.homedir(), '.claude', 'chat-workflow', 'projects.json');
}

/** The project list the hook reads: the one in the home folder when that file exists, else the plugin's own. */
function defaultProjectsFile(pluginRoot) {
  const home = homeProjectsFile();
  return isFile(home) ? home : path.join(pluginRoot, 'workflow', 'projects.json');
}

/** s with every system-reminder tag taken out, again until none is left. */
function stripTags(s) {
  let out = String(s);
  for (let before = null; before !== out; ) {
    before = out;
    out = out.replace(TAG, '');
  }
  return out;
}

/** True when anything (a file or a folder) is at p. */
function exists(p) {
  try {
    fs.statSync(p);
    return true;
  } catch (e) {
    return false;
  }
}

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch (e) {
    return false;
  }
}

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch (e) {
    return false;
  }
}

/** A file's text with no BOM and "\n" line ends, or null when it cannot be read. */
function readText(p) {
  try {
    return fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  } catch (e) {
    return null;
  }
}

/** A folder path in one form for comparing: "/" for "\", no trailing "/", lower case (Windows ignores letter case). */
function folderKey(p) {
  return String(p).trim().replace(/[\\/]+/g, '/').replace(/\/+$/, '').toLowerCase();
}

/** The projects.json entry of the folder, or null (no file, not JSON, not an object, not listed, value not an object). */
function findEntry(projectsFile, projectDir) {
  const t = readText(projectsFile);
  if (t == null) return null;
  let all;
  try {
    all = JSON.parse(t);
  } catch (e) {
    return null;
  }
  if (!isObj(all)) return null;
  const want = folderKey(projectDir);
  const key = Object.keys(all).find((k) => folderKey(k) === want);
  return key !== undefined && isObj(all[key]) ? all[key] : null;
}

/**
 * clean(s): s with every system-reminder tag taken out (again until none is left), and every mention of the project
 * folder (either slash, any letter case) replaced: "." when a path inside it follows, else "the project folder".
 */
function cleaner(projectDir) {
  const pattern = String(projectDir)
    .replace(/[\\/]+$/, '')
    .split(/[\\/]+/)
    .map((seg) => seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('[\\\\/]+');
  const dir = new RegExp(pattern + '([\\\\/])?', 'gi');
  return (s) => stripTags(s).replace(dir, (m, sep) => (sep ? '.' + sep : 'the project folder'));
}

/** The entry's addendum lines: strings only, each on one line, empty ones dropped. */
function addendum(entry, clean) {
  const list = Array.isArray(entry.add) ? entry.add : typeof entry.add === 'string' ? [entry.add] : [];
  return list
    .filter((x) => typeof x === 'string')
    .map((x) => clean(x).replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
}

/** { abs, shown } of the lessons file: the entry's path when it is a relative path inside the project folder, else
 *  LESSONS.md at the top of the project folder. `shown` is the path from the project folder, with "/". */
function lessonsFile(entry, projectDir) {
  const rel = isText(entry.lessons) ? entry.lessons.trim() : '';
  if (rel && !path.isAbsolute(rel) && !/^[a-z]:/i.test(rel)) {
    const abs = path.resolve(projectDir, rel);
    const back = path.relative(projectDir, abs);
    if (back && back !== '..' && !back.startsWith('..' + path.sep) && !path.isAbsolute(back)) {
      return { abs, shown: back.split(path.sep).join('/') };
    }
  }
  return { abs: path.join(projectDir, DEFAULT_LESSONS), shown: DEFAULT_LESSONS };
}

/** Every lesson line of a lessons file: { num, numText, date, noPaste, text }. Other lines are not lessons. */
function parseLessons(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const m = LESSON_LINE.exec(line.trimEnd());
    if (m) out.push({ num: Number(m[1]), numText: m[1], date: m[2], noPaste: !!m[3], text: m[4].trim() });
  }
  return out;
}

/** The newest lessons: the latest date first, then the highest number (design-lessons.md 2.3 item 3). */
function newest(lessons) {
  return lessons
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.num - a.num))
    .slice(0, NEWEST);
}

/** One lesson for the lessons line: "L23 (2026-11-28) <text>." at most LESSON_MAX characters ("..." when cut). */
function lessonPiece(l, clean) {
  const s = ('L' + l.numText + ' (' + l.date + (l.noPaste ? ', no paste' : '') + ') ' + clean(l.text)).trimEnd();
  const whole = /[.!?]$/.test(s) ? s : s + '.';
  return whole.length <= LESSON_MAX ? whole : s.slice(0, LESSON_MAX - 3).trimEnd() + '...';
}

/** The lessons line, plus the warning line when there are more than 60 lessons, or the "no lessons file" line. */
function lessonsLines(file, clean) {
  const t = isFile(file.abs) ? readText(file.abs) : null;
  if (t == null) return [WORDS.none];
  const all = parseLessons(t);
  let line = WORDS.count(clean(file.shown), all.length);
  if (all.length) line += ' ' + WORDS.newest + ' ' + newest(all).map((l) => lessonPiece(l, clean)).join(' ');
  return all.length > LESSONS_WARN ? [line, WORDS.over] : [line];
}

/** The whole text, at most CAP characters: addendum lines are dropped from the last one, then the lessons lines.
 *  The workflow text is never cut. */
function fit(text, adds, lessons) {
  const join = (a, l) => [text, a.join('\n'), l.join('\n')].filter(Boolean).join('\n\n');
  const kept = adds.slice();
  let out = join(kept, lessons);
  while (out.length > CAP && kept.length) {
    kept.pop();
    out = join(kept, lessons);
  }
  return out.length > CAP ? text : out;
}

/**
 * The text a new chat gets, or '' when this project gets nothing (see the silent cases at the top).
 * opts: { projectDir, pluginRoot, globalOffFile, projectsFile }, all required. Reads files only; never throws.
 */
function build(opts) {
  try {
    const o = isObj(opts) ? opts : {};
    if (![o.pluginRoot, o.globalOffFile, o.projectsFile].every(isText)) return '';
    if (exists(o.globalOffFile)) return '';
    const dir = typeof o.projectDir === 'string' ? o.projectDir.trim() : '';
    if (!dir || !path.isAbsolute(dir) || !isDir(dir)) return '';
    const entry = findEntry(o.projectsFile, dir);
    if (!entry) return '';
    if (!isFile(path.join(dir, '.claude', 'status-hooks.json'))) return '';
    if (exists(path.join(dir, '.claude', 'status-hooks', 'OFF'))) return '';
    const clean = cleaner(dir);
    const raw = readText(path.join(o.pluginRoot, 'workflow', 'chat-workflow.md'));
    const text = raw == null ? '' : clean(raw).trim();
    if (!text) return '';
    return stripTags(fit(text, addendum(entry, clean), lessonsLines(lessonsFile(entry, dir), clean)));
  } catch (e) {
    return '';
  }
}

/** The hook's stdout for a text: one JSON object and a line end, or '' for no text. */
function hookOutput(text) {
  if (!text) return '';
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }) + '\n';
}

/** "cwd" of the hook input, or '' (empty, not JSON, not an object, no cwd). */
function cwdFromInput(raw) {
  try {
    const x = JSON.parse(String(raw == null ? '' : raw).replace(/^\uFEFF/, '').trim());
    return isObj(x) && typeof x.cwd === 'string' ? x.cwd.trim() : '';
  } catch (e) {
    return '';
  }
}

/** All of stdin as text. Gives up after `ms` (a run by hand with no input must not hang). Never rejects. */
function readStdin(ms) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const chunks = [];
    let size = 0;
    let done = false;
    let timer = null;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        stdin.removeAllListeners('data');
        stdin.pause();
        stdin.destroy();
      } catch (e) {
        /* nothing left to close */
      }
      resolve(Buffer.concat(chunks).toString('utf8'));
    };
    timer = setTimeout(finish, ms);
    try {
      stdin.on('data', (c) => {
        const b = Buffer.isBuffer(c) ? c : Buffer.from(String(c), 'utf8');
        size += b.length;
        if (size > STDIN_MAX) return finish();
        chunks.push(b);
        return undefined;
      });
      stdin.on('end', finish);
      stdin.on('error', finish);
    } catch (e) {
      finish();
    }
  });
}

/**
 * The hook run: the project folder from CLAUDE_PROJECT_DIR, else "cwd" of the hook input; then build() with the real
 * files. Resolves to the stdout text ('' or one JSON object and a line end). Never rejects.
 * opts (tests only; the hook passes none): { env, readInput, pluginRoot, globalOffFile, projectsFile }.
 */
async function main(opts) {
  try {
    const o = isObj(opts) ? opts : {};
    const env = isObj(o.env) ? o.env : process.env;
    let dir = typeof env.CLAUDE_PROJECT_DIR === 'string' ? env.CLAUDE_PROJECT_DIR.trim() : '';
    if (!dir) dir = cwdFromInput(await (typeof o.readInput === 'function' ? o.readInput() : readStdin(STDIN_WAIT_MS)));
    const root = isText(o.pluginRoot) ? o.pluginRoot : PLUGIN_ROOT;
    return hookOutput(
      build({
        projectDir: dir,
        pluginRoot: root,
        globalOffFile: isText(o.globalOffFile) ? o.globalOffFile : globalOffFile(),
        projectsFile: isText(o.projectsFile) ? o.projectsFile : defaultProjectsFile(root),
      })
    );
  } catch (e) {
    return '';
  }
}

module.exports = { build, main, hookOutput, globalOffFile, homeProjectsFile, CAP, LESSON_MAX, WORDS };

if (require.main === module) {
  const quiet = () => {
    process.exitCode = 0;
  };
  process.exitCode = 0;
  process.on('uncaughtException', quiet);
  process.on('unhandledRejection', quiet);
  process.stdout.on('error', quiet);
  main()
    .then((out) => {
      if (out) process.stdout.write(out);
    })
    .then(quiet, quiet);
}
