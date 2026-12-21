// Register only when a reader explicitly requests a book. Cache.addAll commits
// the complete batch together, so a broken connection leaves the old copy usable.
const $ = id => document.getElementById(id);
const prefix = 'epbm-book-v1-';
const supported = () => 'serviceWorker' in navigator && 'caches' in window && window.isSecureContext;
const busy = new Set();
const key = slug => prefix + slug;

async function save(slug) {
  const response = await fetch('/offline-books.json', { cache: 'no-store', credentials: 'omit' });
  if (!response.ok) throw new Error('Book list unavailable');
  const { books, assets } = await response.json();
  const pages = books[slug];
  if (!/^[a-z0-9-]+$/.test(slug) || !pages?.length ||
      !pages.every(p => p.startsWith('/' + slug + '/') && /^\/[a-z0-9-]+\/(?:[a-z0-9-]+\/)?$/.test(p)) ||
      !assets.every(p => /^\/_astro\/[\w.-]+\.(js|css)$/.test(p))) throw new Error('Invalid book list');
  await navigator.serviceWorker.register('/reader-sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  const urls = new Set(['/', '/shelf/', '/favicon.svg', ...pages, ...assets]);
  const cache = await caches.open(key(slug));
  await cache.addAll([...urls].map(path => new Request(path, { credentials: 'omit', cache: 'reload', redirect: 'error' })));
  for (const request of await cache.keys()) {
    if (!urls.has(new URL(request.url).pathname)) await cache.delete(request);
  }
}

function button(label, action, name) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'sh-btn';
  b.textContent = label;
  b.setAttribute('aria-label', label + ' · ' + name);
  b.onclick = action;
  return b;
}

async function update(row) {
  const slug = row.dataset.download;
  const controls = row.querySelector('.offline-acts');
  const status = row.querySelector('[role="status"]');
  const name = row.querySelector('a').firstChild.textContent;
  if (busy.has(slug)) return;
  let saved;
  try {
    saved = await caches.has(key(slug)) && !!await caches.match('/' + slug + '/', {cacheName:key(slug)});
  } catch {
    status.textContent = 'Storage unavailable. Use the subject PDF instead.';
    return;
  }
  row.dataset.saved = saved ? 'yes' : 'no';
  const run = async action => {
    if (busy.has(slug)) return;
    busy.add(slug);
    for (const b of controls.children) b.disabled = true;
    status.textContent = action === 'remove' ? 'Removing…' : 'Saving chapters and quiz…';
    let error;
    try {
      if (action === 'remove') await caches.delete(key(slug));
      else await save(slug);
    } catch {
      error = action === 'remove' ? 'Couldn’t remove this copy.' :
        'Couldn’t save the book. Check your connection and available space, then retry.';
    } finally {
      busy.delete(slug);
      await update(row);
      if (error) status.textContent = error + (saved ? ' Your previous copy is still available.' : '');
    }
  };
  controls.replaceChildren(button(saved ? 'Update' : 'Save offline', () => run('save'), name));
  if (saved) controls.append(button('Remove', () => run('remove'), name));
  status.textContent = saved ? 'Available offline' : '';
}

export async function setupDownloads(chosen) {
  $('offline-unsupported').hidden = supported();
  if (!supported()) return;
  const rows = [...document.querySelectorAll('[data-download]')];
  await Promise.all(rows.map(update));
  // When arriving from a subject, put that book first. Otherwise bring
  // downloaded copies to the top so the shelf is useful without a connection.
  const rank = row => row.dataset.download === chosen ? 0 : row.dataset.saved === 'yes' ? 1 : 2;
  const ordered = [...rows].sort((a,b) => rank(a) - rank(b));
  if (rows.some((row,i) => row !== ordered[i])) rows[0].parentElement.append(...ordered);
}
