import { put, list } from '@vercel/blob';
import { timingSafeEqual } from 'node:crypto';

const PATH = 'catalog.json';

export async function readCatalog() {
  const { blobs } = await list({ prefix: PATH });
  const b = blobs.find(x => x.pathname === PATH);
  if (!b) return { products: [] };
  const r = await fetch(b.url + '?t=' + Date.now(), { cache: 'no-store' });
  return await r.json();
}

export async function writeCatalog(c) {
  await put(PATH, JSON.stringify(c), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60
  });
}

export function authed(req) {
  const { ADMIN_USER, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_USER || !ADMIN_PASSWORD) return false;
  const got = Buffer.from(req.headers.authorization || '');
  const want = Buffer.from('Basic ' + Buffer.from(ADMIN_USER + ':' + ADMIN_PASSWORD).toString('base64'));
  return got.length === want.length && timingSafeEqual(got, want);
}
