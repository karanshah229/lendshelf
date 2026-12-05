#!/usr/bin/env node
/**
 * Accessibility audit of the Android app across every Maestro flow, with no manual steps.
 *
 *   npm run a11y:android                                   all flows (as `npm run e2e`)
 *   npm run a11y:android -- maestro/flows/reading.yaml     one flow
 *   npm run a11y:android -- --device 32231JEGR12038 ...     pick a phone
 *   npm run a11y:android -- --manual                       no flows: audit while you use the app,
 *                                                         press Enter to finish
 *
 * Needs the app built with the audit (see plugins/with-a11y-audit.js):
 *   LENDSHELF_A11Y_AUDIT=1 npx expo prebuild -p android --no-install, then the usual release build.
 *
 * How it works: it sets `debug.lendshelf.a11y=1` on the phone, which makes the app run Google's
 * Accessibility Test Framework (the engine of the Accessibility Scanner app) on every screen it
 * settles on. Findings are logged under the logcat tag LendShelfA11y while the flows run through
 * scripts/e2e.mjs. Afterwards the switch is turned off and the findings are written to
 * a11y-report/android-<date>.md and .json. Exits with 1 when there is any error-level finding.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import { takePhoneLock } from './phone-lock.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const take = (flag) => {
  const at = args.indexOf(flag);
  return at >= 0 ? args.splice(at, 2)[1] : undefined;
};
const device = take('--device') ?? process.env.ANDROID_SERIAL;
const manualAt = args.indexOf('--manual');
const manual = manualAt >= 0;
if (manual) args.splice(manualAt, 1);
// --report-only a.log,b.log: no phone, just build the report from saved LendShelfA11y logs.
const reportOnly = take('--report-only');

const adbArgs = (...rest) => (device ? ['-s', device, ...rest] : rest);
const adb = (...rest) => spawnSync('adb', adbArgs(...rest), { encoding: 'utf8' });

const outDir = join(root, 'a11y-report');
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
const rawPath = join(outDir, `android-${stamp}.log`);
let rawPaths = [rawPath];
let flowsStatus = 0;

if (reportOnly) {
  rawPaths = reportOnly.split(',');
} else {
  const devices = adb('get-state');
  if (devices.status !== 0) {
    console.error('No phone found over adb (or more than one: pass --device <serial>).');
    process.exit(2);
  }

  takePhoneLock('accessibility audit');
  process.env.LENDSHELF_PHONE_LOCK_HELD = '1';

  adb('logcat', '-c');
  adb('shell', 'setprop', 'debug.lendshelf.a11y', '1');
  // The switch is read when a screen opens: restart the app so the first screen counts too.
  adb('shell', 'am', 'force-stop', 'com.karanshah229.lendshelf');

  const raw = createWriteStream(rawPath);
  const logcat = spawn('adb', adbArgs('logcat', '-v', 'raw', '-s', 'LendShelfA11y:I'), {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  logcat.stdout.pipe(raw);

  const stop = () => {
    adb('shell', 'setprop', 'debug.lendshelf.a11y', '0');
    logcat.kill();
  };
  process.on('SIGINT', () => {
    stop();
    process.exit(130);
  });

  if (manual) {
    adb(
      'shell',
      'monkey',
      '-p',
      'com.karanshah229.lendshelf',
      '-c',
      'android.intent.category.LAUNCHER',
      '1'
    );
    console.log('Audit is on. Use the app on the phone; press Enter here when done.');
    await new Promise((done) => createInterface({ input: process.stdin }).once('line', done));
  } else {
    // Not spawnSync: blocking here would also stop the log capture above, and the phone's small
    // log buffer would drop findings before they were saved.
    flowsStatus = await new Promise((done) => {
      const e2e = spawn(
        process.execPath,
        [join(root, 'scripts', 'e2e.mjs'), ...(device ? ['--device', device] : []), ...args],
        { stdio: 'inherit', env: process.env }
      );
      e2e.on('close', (code) => done(code ?? 1));
      e2e.on('error', () => done(1));
    });
  }

  // Give the last screen time to settle and log.
  await new Promise((r) => setTimeout(r, 2500));
  stop();
  await new Promise((r) => raw.end(r));
}

// --- Report -----------------------------------------------------------------------------------
const findings = new Map();
const setAside = new Map();
let started = false;
const errors = [];
const lines = rawPaths.flatMap((p) =>
  existsSync(p) ? readFileSync(p, 'utf8').split(/\r?\n/) : []
);
for (const line of lines) {
  if (!line.startsWith('{')) continue;
  let j;
  try {
    j = JSON.parse(line);
  } catch {
    continue;
  }
  if (j.event === 'start') started = true;
  if (j.event === 'error') errors.push(j.message);
  if (j.event !== 'finding') continue;
  // Set aside what a screen-reader user never meets, as Accessibility Scanner effectively does:
  // elements hidden from accessibility (the screen behind an open dialog), and contrast
  // estimates for disabled controls (exempt in WCAG) or text only partly on screen.
  const contrast = /Contrast/.test(j.check);
  const why =
    j.important === false
      ? 'hidden from screen readers'
      : contrast && j.enabled === false
        ? 'disabled control'
        : contrast && /partially visible/.test(j.message)
          ? 'partly off screen'
          : null;
  if (why) {
    setAside.set(why, (setAside.get(why) ?? 0) + 1);
    continue;
  }
  const key = [j.check, j.resultId, j.resourceName, j.className, j.contentDescription, j.text].join(
    '|'
  );
  const seen = findings.get(key);
  if (seen) {
    seen.count += 1;
    if (j.screen && !seen.screens.includes(j.screen)) seen.screens.push(j.screen);
  } else findings.set(key, { ...j, count: 1, screens: j.screen ? [j.screen] : [] });
}

if (!started) {
  console.error(
    '\nThe app never reported in: is the installed build made with LENDSHELF_A11Y_AUDIT=1? ' +
      'See plugins/with-a11y-audit.js.'
  );
  process.exit(2);
}

const list = [...findings.values()].sort((a, b) =>
  a.type === b.type ? a.check.localeCompare(b.check) : a.type === 'ERROR' ? -1 : 1
);
const byCheck = new Map();
for (const f of list) {
  const k = `${f.type} ${f.check}`;
  byCheck.set(k, (byCheck.get(k) ?? 0) + 1);
}
const element = (f) =>
  [
    f.text && `text "${f.text}"`,
    f.contentDescription && `label "${f.contentDescription}"`,
    f.resourceName && `id ${f.resourceName}`,
    f.className && (f.className.split('.').pop() ?? f.className),
  ]
    .filter(Boolean)
    .join(', ');
const cell = (s) =>
  String(s ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\n/g, ' ');

const md = [
  `# Android accessibility audit, ${stamp}`,
  '',
  `Engine: Google Accessibility Test Framework (Accessibility Scanner's checks), preset LATEST.`,
  `Run: ${reportOnly ? `from saved logs ${reportOnly}` : manual ? 'manual' : `Maestro flows ${args.length ? args.join(' ') : '(all)'}`}; flows exit code ${flowsStatus}.`,
  '',
  `${list.filter((f) => f.type === 'ERROR').length} errors, ${list.filter((f) => f.type === 'WARNING').length} warnings (unique).`,
  ...(setAside.size
    ? [
        '',
        `Set aside (not counted): ${[...setAside.entries()].map(([k, n]) => `${n} ${k}`).join(', ')}.`,
      ]
    : []),
  '',
  '## By check',
  '',
  '| Level | Check | Unique findings |',
  '|---|---|---|',
  ...[...byCheck.entries()].map(([k, n]) => {
    const [type, check] = k.split(' ');
    return `| ${type} | ${check} | ${n} |`;
  }),
  '',
  '## Findings',
  '',
  '| # | Level | Check | Screen | Element | Bounds | Message |',
  '|---|---|---|---|---|---|---|',
  ...list.map(
    (f, i) =>
      `| ${i + 1} | ${f.type} | ${f.check} | ${cell(f.screens.join('; '))} | ${cell(element(f))} | ${f.bounds ?? ''} | ${cell(f.message)} |`
  ),
  ...(errors.length ? ['', '## Audit errors', '', ...errors.map((e) => `- ${cell(e)}`)] : []),
  '',
].join('\n');

const base = join(outDir, `android-${stamp}`);
writeFileSync(`${base}.md`, md);
writeFileSync(`${base}.json`, JSON.stringify({ stamp, flowsStatus, findings: list }, null, 2));
console.log(
  `\n${byCheck.size ? [...byCheck.entries()].map(([k, n]) => `${k}: ${n}`).join('\n') : 'No findings.'}`
);
console.log(`\nReport: ${base}.md`);
process.exit(list.some((f) => f.type === 'ERROR') ? 1 : 0);
