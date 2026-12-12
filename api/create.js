import { generateWithFallback } from '../lib/generate.js';
import { loadTest, normalizeTopic, saveTest, testId } from '../lib/store.js';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const topic = normalizeTopic(req.body?.topic);
  const variant = Number.isInteger(req.body?.variant) ? req.body.variant : 0;
  if (topic.length < 2 || topic.length > 80) return res.status(400).json({ error: 'topic_length' });

  const id = testId(topic, variant);
  try {
    const existing = await loadTest(id);
    if (existing) return res.status(200).json({ id, cached: true });
    const test = await generateWithFallback(topic, process.env.ASI_ONE_API_KEY);
    test.topic = topic;
    test.created = new Date().toISOString();
    await saveTest(id, test);
    return res.status(200).json({ id, cached: false, ms: test.meta.ms, model: test.meta.model });
  } catch (err) {
    if (err.status === 429) return res.status(429).json({ error: 'busy', retryAfter: err.retryAfter || 20 });
    if (err.status === 400) return res.status(400).json({ error: 'blocked' });
    console.error('create failed', topic, err.message);
    return res.status(502).json({ error: 'generation_failed' });
  }
}
