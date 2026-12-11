'use strict';
/* Tests for hooks/workflow.js. Run: node --test tests/workflow.test.js
 *
 * Every folder these tests make is under os.tmpdir(), inside one leon-wf-test-* folder per run. Nothing is deleted
 * (Leon's rule: never delete); the folders are a few kilobytes. The real switch file
 * (<home>\.claude\chat-workflow\OFF) is never made, and no real project folder is used. Most CLI tests read the
 * shipped projects.json, which is empty, so a temp folder is never listed there. One CLI test runs a copy of the hook in
 * a temp plugin folder (with its own projects.json) and a temp home (USERPROFILE and HOME), so its switch is a temp file.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const W = require('../hooks/workflow.js');

const ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.join(ROOT, 'hooks', 'workflow.js');
const TEXT = fs
  .readFileSync(path.join(ROOT, 'workflow', 'chat-workflow.md'), 'utf8')
  .replace(/\r\n?/g, '\n')
  .trim(); // trim() also takes off a BOM
const FIRST = "Chat workflow (from Leon's leon-team plugin).";
const ADD = 'Lessons: LESSONS.md. Test addendum line.';
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), 'leon-wf-test-'));
let made = 0;

/** A new empty folder inside BASE. */
function folder(name) {
  made += 1;
  const dir = path.join(BASE, made + '-' + name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** A project folder: .claude\status-hooks.json (unless status is false), .claude\status-hooks\OFF (when off), files. */
function project({ status = true, off = false, files = {} } = {}) {
  const dir = folder('Project Folder');
  fs.mkdirSync(path.join(dir, '.claude'));
  if (status) fs.writeFileSync(path.join(dir, '.claude', 'status-hooks.json'), '{}\n');
  if (off) {
    fs.mkdirSync(path.join(dir, '.claude', 'status-hooks'));
    fs.writeFileSync(path.join(dir, '.claude', 'status-hooks', 'OFF'), '');
  }
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

/** build() options: a temp projects.json holding `entries` (an object, or raw text), a temp switch path never made. */
function opts(projectDir, entries, extra) {
  const dir = folder('settings');
  const projectsFile = path.join(dir, 'projects.json');
  fs.writeFileSync(projectsFile, typeof entries === 'string' ? entries : JSON.stringify(entries));
  return Object.assign({ projectDir, pluginRoot: ROOT, globalOffFile: path.join(dir, 'chat-workflow', 'OFF'), projectsFile }, extra);
}

/** build() options for a project listed under its own path. */
const listed = (dir, entry = { lessons: 'LESSONS.md', add: [ADD] }, extra) => opts(dir, { [dir]: entry }, extra);

/** A LESSONS.md with a header (whose lines are not lessons) and rows [number, date, text, no paste]. */
const lessons = (rows) =>
  '# TEST - Lessons\n\nHow this file works:\n- One lesson is one line: `- L<number> (<YYYY-MM-DD>) <the lesson>. Source: <where>.`\n\n## Top 10\n\n' +
  rows.map(([n, d, t, np]) => '- L' + n + ' (' + d + (np ? ', no paste' : '') + ') ' + t).join('\n') +
  '\n';

/** Every file and folder below dir with its size and time: the same list before and after means nothing was written. */
function snapshot(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const st = fs.statSync(p);
      out.push(path.relative(dir, p) + '|' + (e.isDirectory() ? 'folder' : st.size) + '|' + st.mtimeMs);
      if (e.isDirectory()) walk(p);
    }
  };
  walk(dir);
  return out.sort();
}

const lastLine = (s) => s.split('\n').pop();

/** The environment for a CLI run: this process's, without CLAUDE_PROJECT_DIR (never printed). */
function cliEnv(extra) {
  const env = Object.assign({}, process.env);
  delete env.CLAUDE_PROJECT_DIR;
  return Object.assign(env, extra);
}

test('shipped files: the allow-list is empty, the workflow text is under the cap, hooks.json', () => {
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(ROOT, 'workflow', 'projects.json'), 'utf8')), {});
  assert.ok(TEXT.startsWith(FIRST));
  assert.ok(TEXT.length < W.CAP, 'the workflow text has ' + TEXT.length + ' characters');
  assert.doesNotMatch(TEXT, /system-reminder/i);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks', 'hooks.json'), 'utf8')), {
    hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'node', args: ['${CLAUDE_PLUGIN_ROOT}/hooks/workflow.js'], timeout: 5 }] }] },
  });
});

test('a listed project gets the workflow text, its addendum lines and the lessons line, in that order', () => {
  const out = W.build(listed(project()));
  assert.equal(out, TEXT + '\n\n' + ADD + '\n\n' + W.WORDS.none);
  assert.ok(out.split('\n')[0].startsWith(FIRST));
});

test('silent: the global OFF switch exists', () => {
  const o = listed(project());
  fs.mkdirSync(path.dirname(o.globalOffFile));
  fs.writeFileSync(o.globalOffFile, '');
  assert.equal(W.build(o), '');
});

test('silent: no project folder, a missing folder, a file, a relative path', () => {
  const dir = project();
  const file = path.join(dir, 'a file.txt');
  fs.writeFileSync(file, 'x');
  for (const p of ['', '   ', undefined, null, 42, path.join(dir, 'missing'), file, 'relative\\folder']) {
    assert.equal(W.build(opts(p, { [String(p)]: {} })), '', 'case ' + typeof p);
  }
});

test('silent: the folder is not in projects.json', () => {
  const dir = project();
  assert.equal(W.build(opts(dir, { [project()]: {} })), '');
  assert.equal(W.build(opts(dir, {})), '');
});

test('silent: .claude\\status-hooks.json is missing (or is a folder)', () => {
  const dir = project({ status: false });
  assert.equal(W.build(listed(dir)), '');
  fs.mkdirSync(path.join(dir, '.claude', 'status-hooks.json'));
  assert.equal(W.build(listed(dir)), '');
});

test('silent: the project status OFF switch exists', () => {
  assert.equal(W.build(listed(project({ off: true }))), '');
});

test('silent: projects.json missing, not JSON or not an object, the entry not an object, options missing', () => {
  const dir = project();
  const o = listed(dir);
  assert.equal(W.build(Object.assign({}, o, { projectsFile: path.join(dir, 'nothing.json') })), '');
  for (const bad of ['{ not json', '[]', 'null', JSON.stringify({ [dir]: true }), JSON.stringify({ [dir]: 'LESSONS.md' })]) {
    assert.equal(W.build(opts(dir, bad)), '');
  }
  for (const k of ['pluginRoot', 'globalOffFile', 'projectsFile']) assert.equal(W.build(Object.assign({}, o, { [k]: '' })), '');
  assert.equal(W.build(null), '');
  assert.equal(W.build(), '');
});

test('the folder matches its key whatever the letter case, slash style or trailing slash', () => {
  const dir = project();
  const fwd = dir.replace(/\\/g, '/');
  for (const key of [dir.toUpperCase(), dir.toLowerCase(), fwd, dir + '\\', fwd + '/', fwd + '//']) {
    assert.ok(W.build(opts(dir, { [key]: {} })).startsWith(FIRST));
  }
  assert.ok(W.build(opts(dir.toLowerCase() + '\\', { [fwd]: {} })).startsWith(FIRST));
});

test('lessons: the count and the 3 newest, in the fixed words', () => {
  const dir = project({
    files: {
      'LESSONS.md': lessons([
        [1, '2026-11-20', 'Oldest lesson. Source: a.'],
        [2, '2026-11-21', 'Second lesson. Source: b.'],
        [3, '2026-11-22', 'Third lesson with no full stop at the end'],
        [4, '2026-11-23', 'Fourth lesson. Source: d.', true],
        [5, '2026-11-24', 'Fifth lesson. Source: e.'],
      ]),
    },
  });
  assert.equal(
    lastLine(W.build(listed(dir))),
    'LESSONS.md has 5 lessons. Newest: L5 (2026-11-24) Fifth lesson. Source: e. L4 (2026-11-23, no paste) Fourth lesson. Source: d. ' +
      'L3 (2026-11-22) Third lesson with no full stop at the end.'
  );
});

test('lessons: one lesson (Windows line ends), and a file with no lesson lines', () => {
  const one = project({ files: { 'LESSONS.md': lessons([[7, '2026-11-01', 'Only one. Source: x.']]).replace(/\n/g, '\r\n') } });
  assert.equal(lastLine(W.build(listed(one))), 'LESSONS.md has 1 lesson. Newest: L7 (2026-11-01) Only one. Source: x.');
  const none = project({ files: { 'LESSONS.md': '# TEST - Lessons\n\n- L? not a lesson\n- L8 (26-11-01) bad date\n  - L9 (2026-11-01) indented\n' } });
  assert.equal(lastLine(W.build(listed(none))), 'LESSONS.md has 0 lessons.');
});

test('lessons: more than 60 adds the warning line; exactly 60 does not', () => {
  const rows = Array.from({ length: 61 }, (_, i) => [i + 1, '2026-11-01', 'Lesson ' + (i + 1) + '. Source: s.']);
  const lines = W.build(listed(project({ files: { 'LESSONS.md': lessons(rows) } }))).split('\n');
  assert.equal(lines.pop(), 'Over 60 lessons: merge or move some to LESSONS-archive.md.');
  assert.equal(lines.pop(), 'LESSONS.md has 61 lessons. Newest: L61 (2026-11-01) Lesson 61. Source: s. L60 (2026-11-01) Lesson 60. Source: s. L59 (2026-11-01) Lesson 59. Source: s.');
  const sixty = W.build(listed(project({ files: { 'LESSONS.md': lessons(rows.slice(0, 60)) } })));
  assert.doesNotMatch(sixty, /Over 60/);
  assert.match(lastLine(sixty), /^LESSONS\.md has 60 lessons\. Newest: L60 /);
});

test('lessons: no lessons file (or a folder in its place) gives the "No lessons file yet" line', () => {
  // The no-file line, word for word (Leon, 27 Nov 2026).
  assert.equal(
    lastLine(W.build(listed(project()))),
    "No lessons file yet. Make it now, before other work, from this project's starter lessons (leon-team:lessons skill). Not in an unattended run.",
  );
  const dir = project();
  fs.mkdirSync(path.join(dir, 'LESSONS.md'));
  assert.equal(lastLine(W.build(listed(dir))), W.WORDS.none);
});

test('lessons: newest by date first, then by number (leading zeros read as numbers)', () => {
  const dir = project({
    files: {
      'LESSONS.md': lessons([
        ['09', '2026-11-25', 'Nine. Source: s.'],
        ['10', '2026-11-25', 'Ten. Source: s.'],
        [30, '2026-11-02', 'Thirty, old. Source: s.'],
        ['08', '2026-11-26', 'Eight, the newest date. Source: s.'],
        [11, '2026-11-24', 'Eleven. Source: s.'],
      ]),
    },
  });
  assert.equal(
    lastLine(W.build(listed(dir))),
    'LESSONS.md has 5 lessons. Newest: L08 (2026-11-26) Eight, the newest date. Source: s. L10 (2026-11-25) Ten. Source: s. L09 (2026-11-25) Nine. Source: s.'
  );
});

test('lessons: each newest lesson is cut at 160 characters', () => {
  const long = 'A very long lesson that goes on and on. '.repeat(8) + 'Source: s.';
  const dir = project({ files: { 'LESSONS.md': lessons([[1, '2026-11-01', long], [2, '2026-11-02', long]]) } });
  const line = lastLine(W.build(listed(dir)));
  const pieces = line.slice(line.indexOf('Newest: ') + 8).split(/ (?=L\d+ \()/);
  assert.equal(pieces.length, 2);
  for (const p of pieces) {
    assert.ok(p.length <= W.LESSON_MAX && p.length >= W.LESSON_MAX - 3, 'piece of ' + p.length);
    assert.ok(p.endsWith('...'));
  }
  assert.ok(pieces[0].startsWith('L2 (2026-11-02) A very long lesson'));
});

test('lessons: the path from projects.json; LESSONS.md when it is missing or not a path inside the project', () => {
  const dir = project({
    files: {
      'Brain/Log/Lessons Note.md': lessons([[3, '2026-11-01', 'Deep. Source: s.']]),
      'LESSONS.md': lessons([[1, '2026-11-01', 'Top. Source: s.']]),
    },
  });
  assert.equal(lastLine(W.build(listed(dir, { lessons: 'Brain\\Log\\Lessons Note.md' }))), 'Brain/Log/Lessons Note.md has 1 lesson. Newest: L3 (2026-11-01) Deep. Source: s.');
  for (const bad of [undefined, '', '..\\outside.md', path.join(dir, 'LESSONS.md'), 'C:LESSONS.md', 42]) {
    assert.equal(lastLine(W.build(listed(dir, { lessons: bad }))), 'LESSONS.md has 1 lesson. Newest: L1 (2026-11-01) Top. Source: s.', 'case ' + typeof bad);
  }
  assert.equal(lastLine(W.build(listed(dir, { lessons: 'Brain' }))), W.WORDS.none);
});

test('size cap: addendum lines are cut first (the last one first), never the workflow text', () => {
  const dir = project({ files: { 'LESSONS.md': lessons([[1, '2026-11-01', 'One. Source: s.']]) } });
  const add = [1, 2, 3, 4, 5].map((n) => 'Addendum ' + n + ' ' + 'x'.repeat(500));
  const out = W.build(listed(dir, { lessons: 'LESSONS.md', add }));
  assert.ok(out.length <= W.CAP, 'output of ' + out.length);
  assert.ok(out.startsWith(TEXT + '\n\n' + add[0] + '\n'));
  assert.ok(out.endsWith('\n\nLESSONS.md has 1 lesson. Newest: L1 (2026-11-01) One. Source: s.'));
  assert.ok(!out.includes('Addendum 5 '));
  const kept = out.slice(TEXT.length + 2, out.lastIndexOf('\n\n')).split('\n');
  assert.ok(kept.length >= 1 && kept.length < 5);
  assert.deepEqual(kept, add.slice(0, kept.length));
});

test('size cap: a workflow text over the cap is given whole and alone; no workflow text is silent', () => {
  const plugin = folder('plugin');
  fs.mkdirSync(path.join(plugin, 'workflow'));
  const big = FIRST + '\n' + 'y'.repeat(W.CAP);
  fs.writeFileSync(path.join(plugin, 'workflow', 'chat-workflow.md'), big + '\n');
  assert.equal(W.build(listed(project(), undefined, { pluginRoot: plugin })), big);
  assert.equal(W.build(listed(project(), undefined, { pluginRoot: folder('plugin-with-no-text') })), '');
});

test('no system-reminder tag and no project folder path ever reach the output', async () => {
  const dir = project();
  const fwd = dir.replace(/\\/g, '/');
  fs.writeFileSync(
    path.join(dir, 'LESSONS.md'),
    lessons([[1, '2026-11-01', 'Tags <system-reminder>x</system-reminder> go. Source: ' + dir + '\\docs\\a.md and ' + fwd.toUpperCase() + '.']])
  );
  const o = listed(dir, { add: ['Folder ' + dir + ' and <SYSTEM-REMINDER >.', 'Nested <system-<system-reminder>reminder> tag.'] });
  const out = W.build(o);
  assert.ok(out.startsWith(FIRST));
  assert.doesNotMatch(out, /system-reminder/i);
  assert.ok(!out.toLowerCase().includes(dir.toLowerCase()) && !out.toLowerCase().includes(fwd.toLowerCase()));
  assert.ok(out.includes('Folder the project folder and .'));
  assert.ok(out.includes('Nested  tag.'));
  assert.ok(out.includes('Tags x go. Source: .\\docs\\a.md and the project folder.'));
  const json = await W.main({ env: { CLAUDE_PROJECT_DIR: dir }, pluginRoot: ROOT, globalOffFile: o.globalOffFile, projectsFile: o.projectsFile });
  for (const form of [dir, fwd, JSON.stringify(dir).slice(1, -1)]) assert.ok(!json.toLowerCase().includes(form.toLowerCase()));
});

test('nothing is written: the project folder, the settings and the plugin files are the same after runs', async () => {
  const dir = project({ files: { 'LESSONS.md': lessons([[1, '2026-11-01', 'One. Source: s.']]) } });
  const o = listed(dir);
  const look = () => [dir, path.dirname(o.projectsFile), path.join(ROOT, 'workflow'), path.join(ROOT, 'hooks')].map(snapshot);
  const before = look();
  assert.ok(W.build(o).startsWith(FIRST));
  assert.equal(W.build(opts(dir, {})), '');
  assert.ok((await W.main({ env: { CLAUDE_PROJECT_DIR: dir }, pluginRoot: ROOT, globalOffFile: o.globalOffFile, projectsFile: o.projectsFile })).length > 0);
  spawnSync(process.execPath, [SCRIPT], { env: cliEnv({ CLAUDE_PROJECT_DIR: dir }), input: '', windowsHide: true, timeout: 15000 });
  assert.deepEqual(look(), before);
});

test('main(): the SessionStart JSON; CLAUDE_PROJECT_DIR first, then cwd from the hook input', async () => {
  const dir = project();
  const o = listed(dir);
  const files = { pluginRoot: ROOT, globalOffFile: o.globalOffFile, projectsFile: o.projectsFile };
  const never = () => {
    throw new Error('the hook input must not be read when CLAUDE_PROJECT_DIR is set');
  };
  const out = await W.main(Object.assign({ env: { CLAUDE_PROJECT_DIR: dir }, readInput: never }, files));
  assert.ok(out.endsWith('}\n'));
  const j = JSON.parse(out);
  assert.deepEqual(j, { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: W.build(o) } });
  assert.ok(j.hookSpecificOutput.additionalContext.split('\n')[0].startsWith(FIRST));
  const input = JSON.stringify({ session_id: 'test', hook_event_name: 'SessionStart', source: 'startup', cwd: dir });
  assert.equal(await W.main(Object.assign({ env: {}, readInput: async () => input }, files)), out);
  for (const raw of ['', 'not json', '[]', '{"cwd": 5}', '{"cwd": ""}']) {
    assert.equal(await W.main(Object.assign({ env: {}, readInput: async () => raw }, files)), '');
  }
  assert.equal(await W.main(Object.assign({ env: { CLAUDE_PROJECT_DIR: project() } }, files)), '');
  assert.equal(W.hookOutput(''), '');
});

test('CLI: an unlisted folder, or no folder at all, prints nothing and exits 0', () => {
  const dir = project();
  const cases = [
    [{ CLAUDE_PROJECT_DIR: dir }, ''],
    [{}, JSON.stringify({ session_id: 'test', hook_event_name: 'SessionStart', source: 'startup', cwd: dir })],
    [{}, 'not json'],
    [{}, ''],
    [{ CLAUDE_PROJECT_DIR: path.join(dir, 'missing') }, ''],
  ];
  for (const [env, input] of cases) {
    const r = spawnSync(process.execPath, [SCRIPT], { env: cliEnv(env), input, encoding: 'utf8', windowsHide: true, timeout: 15000 });
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
    assert.equal(r.stderr, '');
  }
});

test('CLI: a hook input that never ends is given up after a short wait; nothing printed, exit 0', async () => {
  const started = Date.now();
  const r = await new Promise((resolve) => {
    const child = spawn(process.execPath, [SCRIPT], { env: cliEnv(), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let out = '';
    let err = '';
    const guard = setTimeout(() => child.kill(), 10000);
    child.stdout.on('data', (c) => (out += c));
    child.stderr.on('data', (c) => (err += c));
    child.stdin.on('error', () => {});
    child.stdin.write('{"cwd": ');
    child.on('close', (code) => {
      clearTimeout(guard);
      resolve({ code, out, err });
    });
  });
  assert.equal(r.code, 0);
  assert.equal(r.out, '');
  assert.equal(r.err, '');
  assert.ok(Date.now() - started < 5000, 'took ' + (Date.now() - started) + ' ms');
});

/** The environment for a CLI run with a temp home. os.homedir() reads USERPROFILE on Windows and HOME elsewhere. */
function homeEnv(home, extra) {
  const env = cliEnv();
  for (const k of Object.keys(env)) if (/^(userprofile|home)$/i.test(k)) delete env[k];
  return Object.assign(env, { USERPROFILE: home, HOME: home }, extra);
}

test('the real global switch is <home>\\.claude\\chat-workflow\\OFF, and os.homedir() follows USERPROFILE', () => {
  const real = W.globalOffFile();
  assert.ok(real === path.join(os.homedir(), '.claude', 'chat-workflow', 'OFF'), 'globalOffFile() is not under os.homedir()');
  assert.ok(real.endsWith(path.sep + path.join('.claude', 'chat-workflow', 'OFF')), 'globalOffFile() does not end in .claude, chat-workflow, OFF');
  if (process.platform === 'win32') {
    assert.ok(/^[A-Za-z]:\\.+\\\.claude\\chat-workflow\\OFF$/.test(real), 'not shaped like C:\\Users\\<name>\\.claude\\chat-workflow\\OFF');
  }
  const home = folder('home');
  const code = 'process.stdout.write(require(process.argv[process.argv.length - 1]).globalOffFile())';
  const r = spawnSync(process.execPath, ['-e', code, SCRIPT], { env: homeEnv(home), encoding: 'utf8', windowsHide: true, timeout: 15000 });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, path.join(home, '.claude', 'chat-workflow', 'OFF'));
});

test('CLI: a plugin copy that lists a project prints one JSON line, exit 0; a subfolder and the global OFF stay silent', () => {
  const plugin = folder('plugin copy');
  fs.mkdirSync(path.join(plugin, 'hooks'));
  fs.mkdirSync(path.join(plugin, 'workflow'));
  const script = path.join(plugin, 'hooks', 'workflow.js');
  fs.copyFileSync(SCRIPT, script);
  fs.copyFileSync(path.join(ROOT, 'workflow', 'chat-workflow.md'), path.join(plugin, 'workflow', 'chat-workflow.md'));
  const dir = project({
    files: { 'LESSONS.md': lessons([[1, '2026-11-01', 'One. Source: s.']]), 'sub folder/.claude/status-hooks.json': '{}\n' },
  });
  fs.writeFileSync(path.join(plugin, 'workflow', 'projects.json'), JSON.stringify({ [dir]: { lessons: 'LESSONS.md', add: [ADD] } }));
  const home = folder('home');
  const run = (env, input) =>
    spawnSync(process.execPath, [script], { env: homeEnv(home, env), input, encoding: 'utf8', windowsHide: true, timeout: 15000 });
  const startup = (cwd) => JSON.stringify({ session_id: 'test', hook_event_name: 'SessionStart', source: 'startup', cwd });
  const want = TEXT + '\n\n' + ADD + '\n\nLESSONS.md has 1 lesson. Newest: L1 (2026-11-01) One. Source: s.';
  for (const [env, input] of [[{ CLAUDE_PROJECT_DIR: dir }, ''], [{}, startup(dir)]]) {
    const r = run(env, input);
    assert.equal(r.status, 0);
    assert.equal(r.stderr, '');
    assert.ok(r.stdout.endsWith('}\n') && r.stdout.indexOf('\n') === r.stdout.length - 1, 'stdout is not one JSON line');
    assert.deepEqual(JSON.parse(r.stdout), { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: want } });
    assert.ok(!r.stdout.toLowerCase().includes(JSON.stringify(dir).slice(1, -1).toLowerCase()), 'the project path was printed');
  }
  const sub = path.join(dir, 'sub folder');
  for (const [env, input] of [[{ CLAUDE_PROJECT_DIR: sub }, ''], [{}, startup(sub)]]) {
    const r = run(env, input);
    assert.deepEqual([r.status, r.stdout, r.stderr], [0, '', '']);
  }
  fs.mkdirSync(path.join(home, '.claude', 'chat-workflow'), { recursive: true });
  fs.writeFileSync(path.join(home, '.claude', 'chat-workflow', 'OFF'), '');
  const off = run({ CLAUDE_PROJECT_DIR: dir }, '');
  assert.deepEqual([off.status, off.stdout, off.stderr], [0, '', '']);
});

test('silent: a subfolder of a listed project, even one with its own status-hooks.json', async () => {
  const dir = project();
  const sub = path.join(dir, 'sub folder');
  fs.mkdirSync(path.join(sub, '.claude'), { recursive: true });
  const o = listed(dir);
  assert.ok(W.build(o).startsWith(FIRST));
  assert.equal(W.build(Object.assign({}, o, { projectDir: sub })), '');
  fs.writeFileSync(path.join(sub, '.claude', 'status-hooks.json'), '{}\n');
  assert.equal(W.build(Object.assign({}, o, { projectDir: sub })), '');
  const files = { pluginRoot: ROOT, globalOffFile: o.globalOffFile, projectsFile: o.projectsFile };
  assert.equal(await W.main(Object.assign({ env: { CLAUDE_PROJECT_DIR: sub } }, files)), '');
  assert.equal(await W.main(Object.assign({ env: {}, readInput: async () => JSON.stringify({ cwd: sub }) }, files)), '');
});

test('a tag split over two lessons or two addendum lines never reaches the output', () => {
  const dir = project({
    files: {
      'LESSONS.md': lessons([
        [1, '2026-11-01', '> closes it. Source: s.'],
        [2, '2026-11-02', 'Ends with an open tag <system-reminder'],
      ]),
    },
  });
  const out = W.build(listed(dir, { lessons: 'LESSONS.md', add: ['First line ends <system-reminder', '> second line.'] }));
  assert.ok(out.startsWith(FIRST));
  assert.doesNotMatch(out, /system-reminder/i);
  assert.ok(out.includes('LESSONS.md has 2 lessons.'));
});

test('CLI: a project list in the home folder is used in place of the plugin list, and the two are never merged', () => {
  const plugin = folder('plugin copy');
  fs.mkdirSync(path.join(plugin, 'hooks'));
  fs.mkdirSync(path.join(plugin, 'workflow'));
  const script = path.join(plugin, 'hooks', 'workflow.js');
  fs.copyFileSync(SCRIPT, script);
  fs.copyFileSync(path.join(ROOT, 'workflow', 'chat-workflow.md'), path.join(plugin, 'workflow', 'chat-workflow.md'));
  const inHome = project({ files: { 'LESSONS.md': lessons([[1, '2026-11-01', 'One. Source: s.']]) } });
  const inPlugin = project();
  fs.writeFileSync(path.join(plugin, 'workflow', 'projects.json'), JSON.stringify({ [inPlugin]: { add: [ADD] } }));
  const home = folder('home');
  const run = (dir) =>
    spawnSync(process.execPath, [script], { env: homeEnv(home, { CLAUDE_PROJECT_DIR: dir }), input: '', encoding: 'utf8', windowsHide: true, timeout: 15000 });
  const text = (r) => (r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : '');

  // no list in the home folder: the plugin's own list is read
  assert.ok(text(run(inPlugin)).startsWith(FIRST));
  assert.deepEqual([run(inHome).status, run(inHome).stdout, run(inHome).stderr], [0, '', '']);

  // a list in the home folder: only that list is read
  const list = path.join(home, '.claude', 'chat-workflow', 'projects.json');
  fs.mkdirSync(path.dirname(list), { recursive: true });
  fs.writeFileSync(list, JSON.stringify({ [inHome]: { lessons: 'LESSONS.md', add: [ADD] } }));
  assert.equal(text(run(inHome)), TEXT + '\n\n' + ADD + '\n\nLESSONS.md has 1 lesson. Newest: L1 (2026-11-01) One. Source: s.');
  assert.deepEqual([run(inPlugin).status, run(inPlugin).stdout, run(inPlugin).stderr], [0, '', '']);

  // a folder in its place does not count as a list
  const home2 = folder('home');
  fs.mkdirSync(path.join(home2, '.claude', 'chat-workflow', 'projects.json'), { recursive: true });
  const r = spawnSync(process.execPath, [script], { env: homeEnv(home2, { CLAUDE_PROJECT_DIR: inPlugin }), input: '', encoding: 'utf8', windowsHide: true, timeout: 15000 });
  assert.ok(text(r).startsWith(FIRST));

  assert.equal(W.homeProjectsFile(), path.join(os.homedir(), '.claude', 'chat-workflow', 'projects.json'));
});
