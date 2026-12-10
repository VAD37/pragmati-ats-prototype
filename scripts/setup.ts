import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const env = { ...process.env, UV_PROJECT_ENVIRONMENT: join(root, '.venv') };

function run(command: string, args: string[]) {
  const result = spawnSync(command, args, { cwd: root, env, stdio: 'inherit' });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// Use the npm CLI that started this script, including on Windows where npm is a .cmd shim.
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run npm run setup from the checkout.');
for (const dir of ['.', 'web', 'fixtures/cvs', 'tests/ux']) {
  const args = [npm, 'ci', '--prefix', dir];
  if (dir === 'fixtures/cvs' || dir === 'tests/ux') args.push('--ignore-scripts');
  run(process.execPath, args);
}
run('uv', ['sync', '--frozen']);
const hooks = spawnSync('git', ['config', '--get', 'core.hooksPath'], { cwd: root, encoding: 'utf8' });
if (hooks.status === 1) run('git', ['config', '--local', 'core.hooksPath', '.githooks']);
else if (hooks.status !== 0) throw new Error(hooks.error?.message ?? hooks.stderr.trim());
else if (hooks.stdout.trim() !== '.githooks') {
  console.warn('Using your configured core.hooksPath. Run npm run health before committing.');
}
