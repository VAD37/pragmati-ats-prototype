import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('worktree commands follow a branch after its checkout moves', (t) => {
  const temp = realpathSync(mkdtempSync(join(tmpdir(), 'worktree test-')));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const repo = join(temp, 'checkout');
  const remote = join(temp, 'origin');
  const env = { ...process.env, GIT_CONFIG_GLOBAL: join(temp, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1' };
  const run = (cwd: string, command: string, ...args: string[]) =>
    execFileSync(command, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const git = (cwd: string, ...args: string[]) => run(cwd, 'git', ...args);
  const wt = (cwd: string, ...args: string[]) => run(cwd, process.execPath, 'scripts/wt.mjs', ...args);

  git(temp, 'init', '-b', 'main', remote);
  mkdirSync(join(remote, 'scripts'));
  copyFileSync(new URL('../../scripts/wt.mjs', import.meta.url), join(remote, 'scripts', 'wt.mjs'));
  copyFileSync(new URL('../../.gitignore', import.meta.url), join(remote, '.gitignore'));
  // The fixture exercises setup dispatch without downloading dependencies.
  writeFileSync(join(remote, 'package.json'), JSON.stringify({ scripts: { setup: 'node --version' } }));
  git(remote, 'add', '.');
  git(remote, '-c', 'user.name=Setup Test', '-c', 'user.email=setup@example.invalid', 'commit', '-m', 'Fixture');
  git(temp, 'clone', remote, repo);

  wt(repo, 'new', 'feature');
  const nested = join(repo, '.worktrees', 'feature');
  assert.equal(git(nested, 'branch', '--show-current'), 'feature');
  assert.equal(git(repo, 'status', '--porcelain'), '');
  const sibling = join(temp, 'different folder name');
  git(repo, 'worktree', 'move', nested, sibling);
  wt(sibling, 'sync', 'feature');
  writeFileSync(join(sibling, 'draft.txt'), 'unsaved work\n');
  assert.throws(() => wt(repo, 'done', 'feature'), /uncommitted files/);
  assert.ok(existsSync(join(sibling, 'draft.txt')));
  rmSync(join(sibling, 'draft.txt'));
  wt(repo, 'done', 'feature');
  assert.equal(existsSync(sibling), false);
  assert.equal(git(repo, 'branch', '--list', 'feature'), '');
});
