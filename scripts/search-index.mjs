// Builds the Pagefind search index into dist/pagefind.
// Pages are indexed from a temporary copy in which adjacent tags are separated by a space
// (`</b><span>` becomes `</b> <span>`), so words from neighbouring elements don't run together
// in search results. The published pages in dist/ are not changed.
import { readdir, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import * as pagefind from 'pagefind';

const SRC = 'dist', TMP = '.search-tmp';

async function* htmlFiles(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'pagefind') yield* htmlFiles(p); }
    else if (e.name.endsWith('.html')) yield p;
  }
}

await rm(TMP, { recursive: true, force: true });
let n = 0;
for await (const f of htmlFiles(SRC)) {
  const out = path.join(TMP, path.relative(SRC, f));
  await mkdir(path.dirname(out), { recursive: true });
  const html = (await readFile(f, 'utf8')).replace(/(<\/[a-zA-Z][\w-]*>|<br\s*\/?>)(?=<)/g, '$1 ');
  await writeFile(out, html); n++;
}

const { index } = await pagefind.createIndex({});
const { page_count, errors } = await index.addDirectory({ path: TMP });
if (errors.length) { console.error(errors); process.exit(1); }
await rm(path.join(SRC, 'pagefind'), { recursive: true, force: true });
await index.writeFiles({ outputPath: path.join(SRC, 'pagefind') });
await pagefind.close();
await rm(TMP, { recursive: true, force: true });
console.log(`Search index: ${page_count} pages indexed (from ${n} HTML files).`);

// Build a public reading list for each book. Include the compiled shared chunks
// used by the pages, but never account endpoints, editor reports or user data.
const assets = (await readdir('dist/_astro'))
  .filter(name => /\.(js|css)$/.test(name) && !/^(readers|signin)\./.test(name))
  .map(name => '/_astro/' + name);
const books = {};
for (const dir of await readdir('dist', { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const root = path.join('dist', dir.name);
  const pages = [];
  for await (const page of htmlFiles(root)) {
    if (page.endsWith('/index.html')) pages.push('/' + path.relative('dist', page).slice(0, -10));
  }
  if (pages.includes('/' + dir.name + '/quiz/')) books[dir.name] = pages;
}
await writeFile('dist/offline-books.json', JSON.stringify({ assets, books }));
