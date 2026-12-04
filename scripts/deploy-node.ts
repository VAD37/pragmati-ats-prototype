#!/usr/bin/env node
// Read-only look at the deploy node: the stack's containers, the deployer's last log lines, memory.
// Use it when scripts/deploy-check.ts fails. It changes nothing on the node.
// usage: node scripts/deploy-node.ts [--node rpi5|rpi4] [--lines 30]
// exit 0 = the node answered, 1 = ssh failed, 2 = bad usage.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const NODES = ['rpi5', 'rpi4'];
const args = process.argv.slice(2);
let node = 'rpi5';
let lines = 30;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--node') node = args[++i] ?? '';
  else if (args[i] === '--lines') lines = Number(args[++i]);
  else usage(`unknown option ${args[i]}`);
}
if (!NODES.includes(node)) usage(`node must be one of: ${NODES.join(', ')}`);
if (!Number.isInteger(lines) || lines < 1 || lines > 500) usage('lines must be a whole number from 1 to 500');

function usage(msg: string): never {
  console.log(`USAGE: ${msg}`);
  process.exit(2);
}

// On Windows the ssh config and the key agent belong to Windows OpenSSH. Git Bash's ssh cannot use them.
let ssh = 'ssh';
if (process.platform === 'win32') {
  const win = path.join(process.env.WINDIR || 'C:\\Windows', 'System32', 'OpenSSH', 'ssh.exe');
  if (fs.existsSync(win)) ssh = win;
}

// Fixed commands, single quotes only: nothing from the command line reaches the remote shell except the checked number.
const remote = [
  "echo '== containers'",
  "docker ps -a --filter name=pragmati --format '{{.Names}}  {{.Status}}  {{.Image}}'",
  "echo '== deployer log'",
  `docker logs pragmati-deployer-1 --tail ${lines} 2>&1`,
  "echo '== memory by container'",
  "docker stats --no-stream --format '{{.Name}}  {{.MemUsage}}' $(docker ps -q --filter name=pragmati)",
  "echo '== node memory (MB)'",
  'free -m',
].join('; ');

try {
  const out = execFileSync(ssh, ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', node, remote], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 60000,
  });
  console.log(out.trimEnd());
} catch (e) {
  console.log(`FAIL: could not read ${node} over ssh: ${(e instanceof Error ? ('stderr' in e && e.stderr ? String(e.stderr) : e.message) : String(e)).trim().split('\n').pop()}`);
  process.exit(1);
}
