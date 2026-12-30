import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, type DefaultTreeAdapterMap } from 'parse5';
import { z } from 'zod';
import { cli, run, withPayload } from './lark-base.mts';
import { sourceUrl } from './sync-sitemap.mts';

type Node = DefaultTreeAdapterMap['node'];
type Element = DefaultTreeAdapterMap['element'];
interface Content {
  title: string;
  description: string;
  canonical: string;
  image: string;
  body: string;
}
interface Row {
  id: string;
  url: string;
  content: Content;
}

const FIELD_MAP = {
  title: '页面标题',
  description: '页面描述',
  canonical: '规范网址',
  image: '主图网址',
  body: '页面正文',
} as const;
const FIELDS = ['文本', ...Object.values(FIELD_MAP)];
const PAGE = z.object({
  fields: z.array(z.string()),
  data: z.array(z.array(z.unknown())),
  record_id_list: z.array(z.string()),
  has_more: z.boolean(),
});
const UPDATE = z.object({ ignored_fields: z.array(z.unknown()).optional() });

function elements(node: Node): Element[] {
  const result: Element[] = [];
  if ('tagName' in node) result.push(node);
  if ('childNodes' in node) {
    for (const child of node.childNodes) result.push(...elements(child));
  }
  return result;
}

function attr(element: Element, name: string): string {
  return element.attrs.find(item => item.name === name)?.value ?? '';
}

function text(node: Node): string {
  if (node.nodeName === '#text' && 'value' in node) return node.value;
  if ('tagName' in node && ['script', 'style', 'noscript', 'svg'].includes(node.tagName)) return '';
  if (!('childNodes' in node)) return '';
  const children = node.childNodes.map(text).join('');
  return 'tagName' in node && /^(h[1-6]|p|li|tr|div|section|br)$/.test(node.tagName)
    ? `\n${children}\n` : children;
}

export function extractContent(html: string, url: string): Content {
  const document = parse(html);
  const all = elements(document);
  const title = all.find(element => element.tagName === 'title');
  const main = all.find(element => element.tagName === 'main');
  if (!title || !main) throw new Error('The page is missing a title or main element');
  const meta = (name: string, value: string): string =>
    all.find(element => element.tagName === 'meta' && attr(element, name).toLowerCase() === value)
      ?.attrs.find(item => item.name === 'content')?.value ?? '';
  const canonical = all.find(element =>
    element.tagName === 'link' && attr(element, 'rel').split(/\s+/).includes('canonical'));
  const body = text(main).split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
  const pageTitle = text(title).replace(/\s+/g, ' ').trim();
  if (!pageTitle || !body) throw new Error('The page title or main content is empty');
  const image = meta('property', 'og:image');
  return {
    title: pageTitle,
    description: meta('name', 'description').trim(),
    canonical: canonical ? new URL(attr(canonical, 'href'), url).href : url,
    image: image ? new URL(image, url).href : '',
    body,
  };
}

export function records(base: string, table: string, call: typeof cli = cli): Row[] {
  const rows: Row[] = [];
  let offset = 0;
  while (true) {
    const projection = FIELDS.flatMap(field => ['--field-id', field]);
    const page = PAGE.parse(call([
      '+record-list', '--base-token', base, '--table-id', table,
      ...projection, '--format', 'json', '--limit', '200', '--offset', String(offset),
    ]));
    if (page.data.length !== page.record_id_list.length) throw new Error('Base returned mismatched record IDs');
    const indexes = FIELDS.map(field => page.fields.indexOf(field));
    if (indexes.some(index => index < 0)) throw new Error('Base did not return all required fields');
    page.data.forEach((values, index) => {
      const read = (field: string): string => {
        const value = values[page.fields.indexOf(field)];
        if (value == null) return '';
        if (typeof value !== 'string') throw new Error(`Unexpected value in field ${field}`);
        return value;
      };
      rows.push({
        id: page.record_id_list[index],
        url: read('文本'),
        content: {
          title: read(FIELD_MAP.title), description: read(FIELD_MAP.description),
          canonical: read(FIELD_MAP.canonical), image: read(FIELD_MAP.image), body: read(FIELD_MAP.body),
        },
      });
    });
    if (!page.has_more) {
      if (rows.some(row => !row.url)) throw new Error('A Base record has no source URL');
      if (new Set(rows.map(row => row.url)).size !== rows.length) throw new Error('Base contains duplicate source URLs');
      return rows;
    }
    if (!page.data.length) throw new Error('Base pagination returned an empty page with more records');
    offset += page.data.length;
  }
}

export function update(
  base: string, table: string, updates: Record<string, Content>, call: typeof cli = cli,
): void {
  const updateRecords = Object.fromEntries(Object.entries(updates).map(([id, content]) => [
    id, Object.fromEntries(Object.entries(FIELD_MAP).map(([key, field]) => [field, content[key as keyof Content]])),
  ]));
  withPayload({ update_records: updateRecords }, argument => {
    const result = UPDATE.parse(call([
      '+record-batch-update', '--base-token', base, '--table-id', table, '--json', argument,
    ]));
    if (result.ignored_fields?.length) throw new Error(`Base ignored fields: ${JSON.stringify(result.ignored_fields)}`);
  });
}

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index < 0 ? undefined : args[index + 1];
}

function main(): void {
  const args = process.argv.slice(2);
  const base = option(args, '--base-token');
  const table = option(args, '--table-id');
  const limitValue = option(args, '--limit');
  const limit = limitValue ? Number(limitValue) : Number.MAX_SAFE_INTEGER;
  if (!base || !table || base.startsWith('--') || table.startsWith('--') ||
      !Number.isSafeInteger(limit) || limit < 1) throw new Error('Provide --base-token, --table-id and a positive --limit');
  const rows = records(base, table).filter(row => row.url && (!args.includes('--only-missing') || !row.content.title || !row.content.body)).slice(0, limit);
  const errors: string[] = [];
  let updates: Record<string, Content> = {};
  let updated = 0;
  for (const [index, row] of rows.entries()) {
    try {
      const url = sourceUrl(row.url);
      if (new URL(url).pathname.startsWith('/admin') || new URL(url).pathname.startsWith('/api/')) {
        throw new Error('The source robots.txt disallows this path');
      }
      if (index) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
      const html = run('curl', [
        '--fail', '--silent', '--show-error', '--max-time', '30',
        '--user-agent', 'Mozilla/5.0 (compatible; sitemap-sync/1.0)', url,
      ]);
      const content = extractContent(html, url);
      if (JSON.stringify(content) !== JSON.stringify(row.content)) updates[row.id] = content;
    } catch (error) {
      errors.push(`${row.url}: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (Object.keys(updates).length >= 10 || index === rows.length - 1) {
      const count = Object.keys(updates).length;
      if (count) update(base, table, updates);
      updated += count;
      updates = {};
    }
  }
  console.log(`Checked: ${rows.length}; updated: ${updated}; failed: ${errors.length}`);
  if (errors.length) throw new Error(errors.join('\n'));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`Synchronization failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
