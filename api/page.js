// Serves /t/<id> with link-preview tags filled in, so a shared test shows its own title on X and KakaoTalk.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadTest } from '../lib/store.js';

const TEMPLATE = readFileSync(join(process.cwd(), 'templates', 'test.html'), 'utf8');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export default async function handler(req, res) {
  const { id, r } = req.query;
  const test = await loadTest(id).catch(() => null);
  if (!test) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Location', '/?missing=1');
    return res.status(302).end();
  }
  const result = test.results.find((x) => x.id === r);
  const ko = test.lang === 'ko';
  const title = result
    ? (ko ? `나는 「${result.name}」 · ${test.title}` : `I got "${result.name}" · ${test.title}`)
    : `${test.emoji} ${test.title}`;
  const desc = result ? result.tagline : test.intro;
  const host = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
  const html = TEMPLATE
    .replaceAll('{{LANG}}', ko ? 'ko' : 'en')
    .replaceAll('{{TITLE}}', esc(title))
    .replaceAll('{{DESC}}', esc(desc))
    .replaceAll('{{URL}}', esc(`${host}/t/${id}${result ? `?r=${result.id}` : ''}`))
    .replaceAll('{{OG}}', esc(`${host}/og.png`))
    .replace('{{DATA}}', JSON.stringify({ id, test }).replace(/</g, '\\u003c'));
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(html);
}
