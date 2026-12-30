import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { missingUrls, parseSitemap, sourceUrl, writeBatch } from './sync-sitemap.mts';

test('rejects URLs outside the source origin', () => {
  for (const url of ['http://www.djblabel.com/', 'https://example.com/', 'https://www.djblabel.com@evil.com/']) {
    assert.throws(() => sourceUrl(url));
  }
});

test('parses sitemap indexes and URL lists', () => {
  assert.deepEqual(parseSitemap('<sitemapindex><sitemap><loc>https://www.djblabel.com/a.xml</loc></sitemap></sitemapindex>'), {
    sitemaps: ['https://www.djblabel.com/a.xml'], urls: [],
  });
  assert.deepEqual(parseSitemap('<urlset><url><loc>https://www.djblabel.com/a</loc></url><url><loc>https://www.djblabel.com/b</loc></url></urlset>'), {
    sitemaps: [], urls: ['https://www.djblabel.com/a', 'https://www.djblabel.com/b'],
  });
  assert.deepEqual(parseSitemap('<urlset><url><loc>https://www.djblabel.com/?a=1&amp;b=2</loc></url></urlset>').urls,
    ['https://www.djblabel.com/?a=1&b=2']);
  assert.throws(() => parseSitemap('<urlset>'));
  assert.throws(() => parseSitemap('<!DOCTYPE urlset><urlset/>'));
});

test('only adds missing URLs', () => {
  assert.deepEqual(missingUrls(new Set(['b', 'a', 'c']), new Set(['a', 'old'])), ['b', 'c']);
});

test('writes the requested records and removes its temporary payload', () => {
  let filename = '';
  writeBatch('base', 'table', 'URL', ['https://www.djblabel.com/'], args => {
    filename = args[args.indexOf('--json') + 1].slice(1);
    assert.deepEqual(JSON.parse(readFileSync(filename, 'utf8')), {
      create_records: [{ URL: 'https://www.djblabel.com/' }],
    });
    return { record_id_list: ['record'] };
  });
  assert.equal(existsSync(filename), false);
});

test('reports incomplete writes and removes its temporary payload', () => {
  let filename = '';
  assert.throws(() => writeBatch('base', 'table', 'URL', ['https://www.djblabel.com/'], args => {
    filename = args[args.indexOf('--json') + 1].slice(1);
    return { record_id_list: [] };
  }));
  assert.equal(existsSync(filename), false);
});
