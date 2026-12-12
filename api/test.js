import { loadTest } from '../lib/store.js';

export default async function handler(req, res) {
  const test = await loadTest(req.query.id).catch(() => null);
  if (!test) return res.status(404).json({ error: 'not_found' });
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
  return res.status(200).json(test);
}
