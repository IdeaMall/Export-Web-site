import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { extractContent, records, update } from './sync-content.mts';

test('extracts metadata and readable main content without scripts or navigation', () => {
  const html = `<title>A &amp; B</title><meta name="description" content="Description">
    <link rel="canonical" href="/product/"><meta property="og:image" content="/image.png">
    <nav>Navigation</nav><main><h1>Heading</h1><p>Hello <strong>world</strong>.</p>
    <script>bad()</script><style>bad{}</style></main>`;
  const content = extractContent(html, 'https://www.djblabel.com/product/');
  assert.equal(content.title, 'A & B');
  assert.equal(content.description, 'Description');
  assert.equal(content.canonical, 'https://www.djblabel.com/product/');
  assert.equal(content.image, 'https://www.djblabel.com/image.png');
  assert.equal(content.body, 'Heading\nHello world.');
  assert.doesNotMatch(content.body, /Navigation|bad/);
});

test('rejects pages without meaningful main content', () => {
  assert.throws(() => extractContent('<title>Title</title><main><script>hidden</script></main>', 'https://www.djblabel.com/'));
  assert.throws(() => extractContent('<title>Title</title>', 'https://www.djblabel.com/'));
});

test('reads all pages and maps fields by name', () => {
  const fields = ['页面正文', '文本', '页面标题', '页面描述', '规范网址', '主图网址'];
  const pages = [
    { fields, data: [['body', 'https://www.djblabel.com/', 'title', '', '', '']], record_id_list: ['rec1'], has_more: true },
    { fields, data: [['body2', 'https://www.djblabel.com/a', 'title2', '', '', '']], record_id_list: ['rec2'], has_more: false },
  ];
  const result = records('base', 'table', () => pages.shift());
  assert.equal(result.length, 2);
  assert.equal(result[1].content.title, 'title2');
  assert.equal(result[0].url, 'https://www.djblabel.com/');
});

test('reports ignored fields instead of claiming a successful update', () => {
  let filename = '';
  assert.throws(() => update('base', 'table', {
    rec1: { title: 'Title', description: '', canonical: '', image: '', body: 'Body' },
  }, args => {
    filename = args[args.indexOf('--json') + 1].slice(1);
    const payload = JSON.parse(readFileSync(filename, 'utf8'));
    assert.equal(payload.update_records.rec1['页面正文'], 'Body');
    return { ignored_fields: ['页面正文'] };
  }), /ignored fields/);
  assert.equal(existsSync(filename), false);
});
