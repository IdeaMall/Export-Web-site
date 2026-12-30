# DJB Label

The application is based on the Miaoda full-stack template.

## Source sitemap index

With Node.js 22.18 or newer, curl and an authenticated npm-installed `lark-cli`, sync the source site's sitemap
URLs to an existing Base table with a text field:

```shell
node scripts/sync-sitemap.mts --base-token BASE_TOKEN --table-id TABLE_ID --field FIELD_NAME
```

The field defaults to `文本`. The command adds missing URLs in batches and does
not delete records when a URL disappears from the sitemap. Repeat runs do not
add duplicate URLs. This is a page index only; it does not yet synchronize
page content or media.

Run its tests with:

```shell
node --test scripts/sync-sitemap.test.mts
```