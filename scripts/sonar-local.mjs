#!/usr/bin/env node
/**
 * Runs a SonarQube analysis against a local SonarQube server in Docker.
 *
 *   npm run sonar               start the server if needed, run all coverage, scan, print results
 *   npm run sonar -- --no-tests scan with the coverage files already on disk
 *   npm run sonar -- --down     stop the server (data is kept in Docker volumes)
 *
 * On the first run it changes the default admin password and creates an analysis token,
 * both saved in the git-ignored .sonar/local.json. The dashboard is at http://localhost:9000.
 */
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const compose = join(root, 'scripts', 'sonar', 'compose.yml');
const secretsFile = join(root, '.sonar', 'local.json');
const host = process.env.SONAR_HOST_URL ?? 'http://localhost:9000';
const args = new Set(process.argv.slice(2));

function run(cmd, cwd = root) {
  console.log(`\n> ${cmd}`);
  const r = spawnSync(cmd, { cwd, stdio: 'inherit', shell: true });
  if (r.status !== 0) throw new Error(`Failed (${r.status}): ${cmd}`);
}

async function api(path, { method = 'GET', auth, body } = {}) {
  const headers = {};
  if (auth) headers.Authorization = `Basic ${Buffer.from(auth).toString('base64')}`;
  if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  let res;
  for (let attempt = 1; ; attempt++) {
    try {
      res = await fetch(`${host}${path}`, {
        method,
        headers,
        body: body ? new URLSearchParams(body) : undefined,
      });
      break;
    } catch (e) {
      // The server drops the odd connection while it processes a report.
      if (attempt >= 5) throw e;
      await sleep(2000);
    }
  }
  const text = await res.text();
  if (!res.ok)
    throw Object.assign(new Error(`${method} ${path} → ${res.status} ${text}`), {
      status: res.status,
    });
  return text ? JSON.parse(text) : {};
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer() {
  process.stdout.write('Waiting for SonarQube');
  for (let i = 0; i < 120; i++) {
    try {
      const { status } = await api('/api/system/status');
      if (status === 'UP') return console.log(' up.');
    } catch {
      // not listening yet
    }
    process.stdout.write('.');
    await sleep(3000);
  }
  throw new Error(
    'SonarQube did not start within 6 minutes; see `docker compose -f scripts/sonar/compose.yml logs`'
  );
}

/** The analysis token, creating the admin password and token on first use. */
async function token() {
  const saved = existsSync(secretsFile) ? JSON.parse(readFileSync(secretsFile, 'utf8')) : {};
  if (saved.token) return saved.token;
  const password = saved.password ?? `${randomBytes(18).toString('base64url')}aA1!`;
  if (!saved.password) {
    await api('/api/users/change_password', {
      method: 'POST',
      auth: 'admin:admin',
      body: { login: 'admin', previousPassword: 'admin', password },
    });
  }
  const { token: t } = await api('/api/user_tokens/generate', {
    method: 'POST',
    auth: `admin:${password}`,
    body: { name: `lendshelf-local-${Date.now()}` },
  });
  mkdirSync(dirname(secretsFile), { recursive: true });
  writeFileSync(secretsFile, JSON.stringify({ password, token: t }, null, 2));
  console.log(`Saved the admin password and token in ${secretsFile}`);
  return t;
}

async function waitForTask(auth) {
  const report = readFileSync(join(root, '.scannerwork', 'report-task.txt'), 'utf8');
  const taskId = /ceTaskId=(\S+)/.exec(report)?.[1];
  for (let i = 0; i < 100; i++) {
    const { task } = await api(`/api/ce/task?id=${taskId}`, { auth });
    if (task.status === 'SUCCESS') return task.componentKey;
    if (task.status === 'FAILED' || task.status === 'CANCELED')
      throw new Error(`Analysis ${task.status}`);
    await sleep(2000);
  }
  throw new Error('Analysis did not finish in time');
}

async function summary(auth, key) {
  const gate = await api(`/api/qualitygates/project_status?projectKey=${key}`, { auth });
  const metrics =
    'bugs,vulnerabilities,code_smells,security_hotspots,coverage,duplicated_lines_density,ncloc';
  const { component } = await api(
    `/api/measures/component?component=${key}&metricKeys=${metrics}`,
    { auth }
  );
  const m = Object.fromEntries(component.measures.map((x) => [x.metric, x.value]));
  console.log(`\nQuality gate: ${gate.projectStatus.status}`);
  console.table({
    'Lines of code': m.ncloc,
    Bugs: m.bugs,
    Vulnerabilities: m.vulnerabilities,
    'Security hotspots': m.security_hotspots,
    'Code smells': m.code_smells,
    'Coverage %': m.coverage,
    'Duplication %': m.duplicated_lines_density,
  });
  console.log(`Dashboard: ${host}/dashboard?id=${key}`);
}

async function main() {
  if (args.has('--down')) return run(`docker compose -f "${compose}" down`);

  run(`docker compose -f "${compose}" up -d`);
  await waitForServer();
  const t = await token();

  if (!args.has('--no-tests')) {
    run('npm run test:coverage');
    run('npm run test:coverage --workspace @lendshelf/web');
    run('npm run test:unit:coverage', join(root, 'functions'));
  }

  // The token goes in the environment, so it never shows in the printed command.
  process.env.SONAR_TOKEN = t;
  process.env.SONAR_HOST_URL = host;
  // On Windows the scanner's JVM can fail to open its internal socket in the user's temp
  // folder ("Invalid argument: connect"); a short folder inside the repo avoids that.
  const work = join(root, '.scannerwork');
  mkdirSync(work, { recursive: true });
  const javaOpts = `-Djdk.net.unixdomain.tmpdir=${work.replaceAll('\\', '/')}`;
  run(`npx sonar-scanner-npm "-Dsonar.scanner.javaOpts=${javaOpts}"`);
  const key = await waitForTask(`${t}:`);
  await summary(`${t}:`, key);
}

main().catch((e) => {
  console.error(`\n${e.message}`);
  process.exit(1);
});
