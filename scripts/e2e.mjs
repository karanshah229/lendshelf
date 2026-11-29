#!/usr/bin/env node
/**
 * Runs the Maestro UI flows in maestro/ against a connected Android phone (dev project).
 *
 *   npm run e2e                                      every flow in maestro/flows (config order)
 *   npm run e2e -- maestro/flows/reading.yaml        one flow
 *   npm run e2e -- --include-tags loans              one group (tags are listed in maestro/README.md)
 *   npm run e2e -- --device 32231JEGR12038           pick a phone when more than one is attached
 *   npm run e2e -- --no-finish ...                   skip signing Ravi back in at the end
 *   npm run e2e -- --no-reset                        skip maestro/reset.yaml before the full suite
 *
 * Other options starting with "--" go to `maestro test` as they are.
 *
 * Sign-in codes for the dev test numbers come from CODE_1 … CODE_5 in the environment, or else
 * from the git-ignored firebase-config/TEST-NUMBERS.md. They are handed to Maestro as -e values
 * and never printed by this script.
 *
 * The phone is shared with other projects: this takes ../.phone-lock first (scripts/phone-lock.mjs)
 * and stops if another project holds it.
 *
 * After the flows, pass or fail, maestro/finish.yaml signs Ravi (+91 90000 00002) back in, so
 * the phone is left as the flows expect to find it.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { takePhoneLock } from './phone-lock.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';

/** CODE_n for +91 90000 0000n, from the environment first, then TEST-NUMBERS.md. */
function readCodes() {
  const codes = {};
  const file = join(root, 'firebase-config', 'TEST-NUMBERS.md');
  if (existsSync(file)) {
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\|\s*\+91\s*90000\s*0000(\d)\s*\|\s*(\d{6})\s*\|/);
      if (m) codes[`CODE_${m[1]}`] = m[2];
    }
  }
  for (const n of [1, 2, 3, 4, 5]) {
    const key = `CODE_${n}`;
    if (process.env[key]) codes[key] = process.env[key];
  }
  return codes;
}

/** The Maestro launcher: MAESTRO_BIN, then ~/.maestro/bin, then whatever is on PATH. */
function maestroBin() {
  if (process.env.MAESTRO_BIN) return process.env.MAESTRO_BIN;
  const local = join(homedir(), '.maestro', 'bin', isWindows ? 'maestro.bat' : 'maestro');
  return existsSync(local) ? local : 'maestro';
}

const args = process.argv.slice(2);
const take = (flag) => {
  const at = args.indexOf(flag);
  return at >= 0 ? args.splice(at, 2)[1] : undefined;
};
const device = take('--device') ?? process.env.ANDROID_SERIAL;
const noFinishAt = args.indexOf('--no-finish');
const finish = noFinishAt < 0;
if (!finish) args.splice(noFinishAt, 1);

// "--include-tags loans" style options (and their values) go to Maestro; the rest are targets.
const options = [];
const targets = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) {
    options.push(args[i]);
    if (
      !args[i].includes('=') &&
      args[i + 1] &&
      !args[i + 1].startsWith('--') &&
      !/\.ya?ml$|[\\/]/.test(args[i + 1])
    ) {
      options.push(args[++i]);
    }
  } else {
    targets.push(args[i]);
  }
}
const noResetAt = options.indexOf('--no-reset');
if (noResetAt >= 0) options.splice(noResetAt, 1);
const reset = noResetAt < 0 && !targets.length;
if (!targets.length) targets.push(join('maestro', 'flows'));

const codes = readCodes();
const missing = [1, 2, 3, 4, 5].filter((n) => !codes[`CODE_${n}`]);
if (missing.length) {
  console.error(
    `Missing sign-in codes for test numbers ${missing.join(', ')}. Set CODE_1 … CODE_5 or ` +
      'run `npm run firebase:config` and add firebase-config/TEST-NUMBERS.md (see maestro/README.md).'
  );
  process.exit(1);
}

if (process.env.LENDSHELF_PHONE_LOCK_HELD !== '1') takePhoneLock('maestro e2e flows');

// A locked phone fails every flow half-way through, leaving loans open; stop before starting.
const adbArgs = [...(device ? ['-s', device] : []), 'shell', 'dumpsys', 'window'];
const windowState = spawnSync('adb', adbArgs, { encoding: 'utf8' });
if (windowState.status === 0 && /isKeyguardShowing=true/.test(windowState.stdout)) {
  console.error('The phone is locked. Unlock it, keep the screen on, and run again.');
  process.exit(1);
}

const bin = maestroBin();
// Through the Windows shell a path with spaces must be quoted.
const command = isWindows && /\s/.test(bin) ? `"${bin}"` : bin;
const env = {
  ...process.env,
  MAESTRO_CLI_NO_ANALYTICS: '1',
  MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: 'true',
};
const codeArgs = Object.entries(codes).flatMap(([k, v]) => ['-e', `${k}=${v}`]);

function maestro(testArgs) {
  const result = spawnSync(
    command,
    [...(device ? ['--device', device] : []), 'test', ...codeArgs, ...testArgs],
    // A .bat launcher can only be started through the shell on Windows.
    { cwd: root, stdio: 'inherit', shell: isWindows, env }
  );
  if (result.error) {
    console.error(`Could not start Maestro (${result.error.message}). See maestro/README.md.`);
    process.exit(1);
  }
  return result.status ?? 1;
}

// Before the full suite, undo what a run that stopped half-way may have left on Ravi's account.
if (reset) {
  console.log('Resetting Ravi’s test data (maestro/reset.yaml)…');
  if (maestro([join('maestro', 'reset.yaml')]) !== 0) {
    console.error(
      'Could not reset the test data; see maestro/README.md, "If a run stops half-way".'
    );
  }
}

const status = maestro([...options, ...targets]);
if (finish) {
  console.log('\nSigning Ravi back in (maestro/finish.yaml)…');
  if (maestro([join('maestro', 'finish.yaml')]) !== 0) {
    console.error('Could not sign Ravi back in; check the phone.');
  }
}
process.exit(status);
