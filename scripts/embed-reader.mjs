// Keep each static page usable when a CDN edge has newer HTML than its JS.
// Bundle each unique set of Astro entry points once, in document order. The
// module tag defers execution until the DOM is ready, including the JSON data.
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const bundles = new Map();
const entry = /<script type="module" src="(\/_astro\/[\w.-]+\.js)"><\/script>/g;

export async function embedReader(file) {
  const html = await readFile(file, 'utf8');
  const urls = [...html.matchAll(entry)].map(match => match[1]);
  if (!urls.length) throw new Error('Missing Astro entry in ' + file);
  const imports = urls.map(url => 'import ".' + url + '";').join('\n');
  if (!bundles.has(imports)) {
    const result = await build({
      stdin: { contents: imports, resolveDir: path.resolve('dist') },
      bundle: true, format: 'esm', minify: true, write: false,
      supported: { 'inline-script': false },
    });
    const code = result.outputFiles[0].text;
    if (/<\/script/i.test(code)) throw new Error('Unsafe inline module in ' + file);
    bundles.set(imports, code);
  }
  let added = false;
  const output = html.replace(entry, () => {
    if (added) return '';
    added = true;
    return '<script type="module">' + bundles.get(imports) + '</script>';
  });
  await writeFile(file, output);
}
