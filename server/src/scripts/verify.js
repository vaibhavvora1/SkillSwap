import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function collectJsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectJsFiles(full));
    else if (entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

const files = collectJsFiles(path.resolve(process.cwd(), 'src'));
for (const file of files) {
  const res = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (res.status !== 0) {
    process.exit(res.status || 1);
  }
}
process.stdout.write(`Syntax check passed for ${files.length} files.\n`);

const lint = spawnSync('npm', ['run', 'lint'], { stdio: 'inherit', shell: true });
if (lint.status !== 0) process.exit(lint.status || 1);

const test = spawnSync('npm', ['test'], { stdio: 'inherit', shell: true });
if (test.status !== 0) process.exit(test.status || 1);

process.stdout.write('verify completed successfully.\n');
