import { randomUUID } from 'node:crypto';
import { existsSync, unlinkSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { z } from 'zod';

const ENVELOPE = z.object({ ok: z.boolean(), data: z.unknown().optional(), error: z.unknown().optional() });

export function run(command: string, args: string[]): string {
  const result = spawnSync(command, args, { encoding: 'utf8', windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || `Command failed: ${command}`);
  return result.stdout;
}

export function cli(args: string[]): unknown {
  let command = 'lark-cli';
  let commandArgs = ['base', ...args, '--as', 'user'];
  if (process.platform === 'win32') {
    const entry = (process.env.PATH ?? '').split(delimiter)
      .map(directory => join(directory, 'node_modules', '@larksuite', 'cli', 'scripts', 'run.js'))
      .find(candidate => existsSync(candidate));
    if (!entry) throw new Error('The npm-installed lark-cli entry point was not found');
    command = process.execPath;
    commandArgs = [entry, ...commandArgs];
  }
  const envelope = ENVELOPE.parse(JSON.parse(run(command, commandArgs)));
  if (!envelope.ok) throw new Error(JSON.stringify(envelope.error));
  return envelope.data;
}

export function withPayload<T>(payload: unknown, action: (argument: string) => T): T {
  const filename = `.sitemap-sync-${randomUUID()}.json`;
  let created = false;
  try {
    writeFileSync(filename, JSON.stringify(payload), { flag: 'wx', mode: 0o600 });
    created = true;
    return action(`@${filename}`);
  } finally {
    if (created) unlinkSync(filename);
  }
}
