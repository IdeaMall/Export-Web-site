import { randomUUID } from 'node:crypto';
import { existsSync, unlinkSync, writeFileSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { z } from 'zod';

const SITEMAP = 'https://www.djblabel.com/sitemap-index.xml';
const ORIGIN = 'https://www.djblabel.com';
const ENTRY = z.object({ loc: z.string() });
const ENTRIES = z.union([ENTRY, z.array(ENTRY)]).optional();
const DOCUMENT = z.union([
  z.object({ sitemapindex: z.object({ sitemap: ENTRIES }) }),
  z.object({ urlset: z.object({ url: ENTRIES }) }),
]);
const PAGE = z.object({
  data: z.array(z.array(z.unknown())),
  has_more: z.boolean(),
});
const CREATED = z.object({ record_id_list: z.array(z.string()) });
const ENVELOPE = z.object({ ok: z.boolean(), data: z.unknown().optional(), error: z.unknown().optional() });

export function sourceUrl(value: string): string {
  const parsed = new URL(value);
  if (parsed.origin !== ORIGIN || parsed.username || parsed.password) {
    throw new Error(`Unexpected sitemap URL: ${value}`);
  }
  return parsed.href;
}

export function parseSitemap(xml: string): { sitemaps: string[]; urls: string[] } {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('Sitemap declarations are not allowed');
  if (XMLValidator.validate(xml) !== true) throw new Error('Invalid sitemap XML');
  const document = DOCUMENT.parse(new XMLParser().parse(xml));
  if ('sitemapindex' in document) {
    const entries = document.sitemapindex.sitemap;
    return { sitemaps: entries ? (Array.isArray(entries) ? entries : [entries]).map(entry => sourceUrl(entry.loc)) : [], urls: [] };
  }
  const entries = document.urlset.url;
  return { sitemaps: [], urls: entries ? (Array.isArray(entries) ? entries : [entries]).map(entry => sourceUrl(entry.loc)) : [] };
}

function run(command: string, args: string[]): string {
  const result = spawnSync(command, args, { encoding: 'utf8', windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || `Command failed: ${command}`);
  return result.stdout;
}

function cli(args: string[]): unknown {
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

function readSitemaps(): Set<string> {
  const pending = [SITEMAP];
  const visited = new Set<string>();
  const urls = new Set<string>();
  while (pending.length) {
    const sitemap = sourceUrl(pending.pop()!);
    if (visited.has(sitemap)) continue;
    visited.add(sitemap);
    const xml = run('curl', [
      '--fail', '--silent', '--show-error', '--max-time', '30',
      '--user-agent', 'Mozilla/5.0 (compatible; sitemap-sync/1.0)', sitemap,
    ]);
    const document = parseSitemap(xml);
    pending.push(...document.sitemaps);
    for (const url of document.urls) urls.add(url);
  }
  if (!urls.size) throw new Error('The sitemap contained no URLs; no records were written');
  return urls;
}

function existingUrls(base: string, table: string, field: string): Set<string> {
  const urls = new Set<string>();
  let offset = 0;
  while (true) {
    const page = PAGE.parse(cli([
      '+record-list', '--base-token', base, '--table-id', table,
      '--field-id', field, '--format', 'json', '--limit', '200', '--offset', String(offset),
    ]));
    for (const row of page.data) {
      if (typeof row[0] === 'string' && row[0]) urls.add(row[0]);
    }
    if (!page.has_more) return urls;
    if (!page.data.length) throw new Error('Base pagination returned an empty page with more records');
    offset += page.data.length;
  }
}

export function missingUrls(source: Set<string>, existing: Set<string>): string[] {
  return [...source].filter(url => !existing.has(url)).sort();
}

export function writeBatch(
  base: string, table: string, field: string, urls: string[], call: typeof cli = cli,
): void {
  const filename = `.sitemap-sync-${randomUUID()}.json`;
  let created = false;
  try {
    writeFileSync(filename, JSON.stringify({ create_records: urls.map(url => ({ [field]: url })) }), { flag: 'wx', mode: 0o600 });
    created = true;
    const result = CREATED.parse(call([
      '+record-batch-create', '--base-token', base, '--table-id', table, '--json', `@${filename}`,
    ]));
    if (result.record_id_list.length !== urls.length) throw new Error('Base did not confirm all records in the batch');
  } finally {
    if (created) unlinkSync(filename);
  }
}

function main(): void {
  const args = process.argv.slice(2);
  function option(name: string): string | undefined {
    const index = args.indexOf(name);
    return index < 0 ? undefined : args[index + 1];
  }
  const base = option('--base-token');
  const table = option('--table-id');
  const field = option('--field') ?? '文本';
  if (!base || !table || !field || base.startsWith('--') || table.startsWith('--') || field.startsWith('--')) {
    throw new Error('Usage: node scripts/sync-sitemap.mts --base-token BASE_TOKEN --table-id TABLE_ID [--field FIELD_NAME]');
  }
  const source = readSitemaps();
  const existing = existingUrls(base, table, field);
  const missing = missingUrls(source, existing);
  for (let offset = 0; offset < missing.length; offset += 200) {
    writeBatch(base, table, field, missing.slice(offset, offset + 200));
  }
  console.log(`Sitemap URLs: ${source.size}; added: ${missing.length}; existing: ${source.size - missing.length}`);
  console.log(`Existing records absent from sitemap (not deleted): ${[...existing].filter(url => !source.has(url)).length}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`Synchronization failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
