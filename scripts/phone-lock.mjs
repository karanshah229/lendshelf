/**
 * The test phone is shared with other projects on this machine. Whoever uses it holds
 * ../.phone-lock (next to this repo) with one line: "<project> <ISO time> <purpose>".
 *
 * - Take it only when it is missing, ours, or older than 30 minutes (its holder died).
 * - While holding it, rewrite the time every 5 minutes.
 * - Delete it when done.
 *
 * Set PHONE_LOCK=off to skip (for a phone nobody else uses). The path can be changed with
 * PHONE_LOCK_FILE.
 */
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The main checkout. In a git worktree (.worktree/<name>), .git is a file pointing at
 * <main>/.git/worktrees/<name>, so the lock must sit next to <main>, not next to the worktree.
 */
function mainCheckout(dir) {
  const dotGit = join(dir, '.git');
  if (!existsSync(dotGit) || statSync(dotGit).isDirectory()) return dir;
  const m = readFileSync(dotGit, 'utf8').match(/^gitdir:\s*(.+?)\s*$/m);
  const gitDir = m ? resolve(dir, m[1]) : null;
  const at = gitDir ? gitDir.replace(/\\/g, '/').lastIndexOf('/.git/worktrees/') : -1;
  return at === -1 ? dir : resolve(gitDir.slice(0, at));
}

const root = mainCheckout(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const FILE = process.env.PHONE_LOCK_FILE ?? join(root, '..', '.phone-lock');
const PROJECT = 'lendshelf';
const STALE_MS = 30 * 60 * 1000;
const REFRESH_MS = 5 * 60 * 1000;

function holder() {
  if (!existsSync(FILE)) return null;
  const [project, time, ...purpose] = readFileSync(FILE, 'utf8').trim().split(/\s+/);
  return { project, time: Date.parse(time), purpose: purpose.join(' ') };
}

/** Takes the lock or exits with a message. Returns a release function. */
export function takePhoneLock(purpose) {
  if (process.env.PHONE_LOCK === 'off') return () => {};
  const h = holder();
  if (h && h.project !== PROJECT && Date.now() - h.time < STALE_MS) {
    console.error(
      `The phone is in use by ${h.project} (${h.purpose || 'no purpose given'}, since ` +
        `${new Date(h.time).toLocaleTimeString()}). Try again later, or set PHONE_LOCK=off.`
    );
    process.exit(3);
  }
  writeFileSync(FILE, `${PROJECT} ${new Date().toISOString()} ${purpose}\n`);
  // The scripts wait on Maestro synchronously, which would freeze a timer here: a small helper
  // process refreshes the time instead, and stops by itself once this process is gone.
  const refresher = spawn(
    process.execPath,
    [
      '-e',
      [
        "const fs = require('fs');",
        'const [file, parent, ms, project, purpose] = process.argv.slice(1);',
        'setInterval(() => {',
        '  try { process.kill(Number(parent), 0); } catch { process.exit(0); }',
        '  try {',
        "    if (!fs.readFileSync(file, 'utf8').startsWith(project + ' ')) process.exit(0);",
        "    fs.writeFileSync(file, project + ' ' + new Date().toISOString() + ' ' + purpose + '\\n');",
        '  } catch { process.exit(0); }',
        '}, Number(ms));',
      ].join('\n'),
      FILE,
      String(process.pid),
      String(REFRESH_MS),
      PROJECT,
      purpose,
    ],
    { stdio: 'ignore' }
  );
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    refresher.kill();
    const now = holder();
    if (now?.project === PROJECT && existsSync(FILE)) unlinkSync(FILE);
  };
  process.on('exit', release);
  return release;
}
