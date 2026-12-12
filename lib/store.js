// Tests live in Vercel Blob as public JSON files at t/<id>.json.
import { put } from '@vercel/blob';
import { createHash } from 'node:crypto';

export function normalizeTopic(topic) {
  return String(topic || '').replace(/\s+/g, ' ').trim();
}

// Same topic gives the same id, so repeat requests reuse the saved test instead of calling the model again.
export function testId(topic, variant = 0) {
  return createHash('sha256').update(`${normalizeTopic(topic).toLowerCase()}|${variant}`).digest('base64url').slice(0, 10);
}

export function isValidId(id) {
  return /^[A-Za-z0-9_-]{6,16}$/.test(id || '');
}

// Public read URL of the Blob store, e.g. https://<store>.public.blob.vercel-storage.com (set in Vercel env).
function blobBase() {
  const base = process.env.BLOB_PUBLIC_BASE;
  if (!base) throw new Error('BLOB_PUBLIC_BASE missing');
  return base.replace(/\/$/, '');
}

export async function loadTest(id) {
  if (!isValidId(id)) return null;
  const res = await fetch(`${blobBase()}/t/${id}.json`, { cache: 'no-store' });
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`blob read ${res.status}`);
  return res.json();
}

export async function saveTest(id, test) {
  await put(`t/${id}.json`, JSON.stringify(test), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}
