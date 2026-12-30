# DJB Label

The application is based on the Miaoda full-stack template.

## Base connection diagnostics

The authenticated preview-only endpoint `GET /api/base-diagnostics/connection`
reports whether the platform Base data source is bound and connected. A
reported connection reflects the SDK's current state, not a live connectivity
test or verification of access to a particular table or its records. The
endpoint is not available in the published runtime.

## Source sitemap index

With Node.js 22.18 or newer, curl and an authenticated npm-installed `lark-cli`, sync the source site's sitemap
URLs to an existing Base table with a text field:

```shell
node scripts/sync-sitemap.mts --base-token BASE_TOKEN --table-id TABLE_ID --field FIELD_NAME
```

The field defaults to `文本`. The command adds missing URLs in batches and does
not delete records when a URL disappears from the sitemap. Repeat runs do not
add duplicate URLs.

To synchronize titles, descriptions, canonical URLs, main image URLs and
plain-text page content for the indexed pages, create text fields named
`页面标题`, `页面描述`, `规范网址`, `主图网址` and `页面正文` in the same table,
then run:

```shell
node scripts/sync-content.mts --base-token BASE_TOKEN --table-id TABLE_ID
```

Use `--only-missing` to resume an interrupted import, or `--limit 3` to process
only three records. The command reports failed pages and exits with an error.
Images, rich formatting and other source data are not yet imported.

Run its tests with:

```shell
node --test scripts/sync-sitemap.test.mts scripts/sync-content.test.mts
```