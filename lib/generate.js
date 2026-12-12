// Builds a shareable personality test from a one-line topic with the ASI:One API.
export const MODEL = process.env.ASI_MODEL || 'asi1';
export const FALLBACK_MODEL = 'asi1-mini';
const API_URL = 'https://api.asi1.ai/v1/chat/completions';

const ID = { type: 'string', enum: ['A', 'B', 'C', 'D', 'E', 'F'] };
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['blocked', 'lang', 'title', 'intro', 'emoji', 'results', 'questions'],
  properties: {
    blocked: { type: 'boolean' },
    lang: { type: 'string', enum: ['ko', 'en'] },
    title: { type: 'string' },
    intro: { type: 'string' },
    emoji: { type: 'string' },
    results: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'name', 'tagline', 'description', 'traits', 'best_match'],
        properties: {
          id: ID,
          name: { type: 'string' },
          tagline: { type: 'string' },
          description: { type: 'string' },
          traits: { type: 'array', items: { type: 'string' } },
          best_match: ID,
        },
      },
    },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'options'],
        properties: {
          text: { type: 'string' },
          options: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['text', 'result'],
              properties: { text: { type: 'string' }, result: ID },
            },
          },
        },
      },
    },
  },
};

const SYSTEM = `You write viral, playful personality tests that people share on X, Threads and group chats.
Given a one-line topic, return JSON for one test:
- lang: "ko" if the topic is Korean, otherwise "en". Write everything in that language. Korean must sound like a native Korean internet post (casual 반말 questions are fine), never translated English.
- title: catchy test title, max 30 characters. intro: one line, max 60 characters. emoji: one emoji.
- results: exactly 6 types with ids A-F. name: short type name (max 12 characters). tagline: one punchy line that people want to screenshot (max 40 characters). description: 2 sentences, specific and funny, no generic horoscope filler. traits: 3 short traits. best_match: another id.
- questions: exactly 10 everyday situational questions tied to the topic. Each has 3 or 4 options. Each option points to one result id. Spread options so every result id appears at least 5 times across all questions.
- Keep it kind: no insults about real people, no sexual content, no hate. If the topic asks for that, set blocked=true and fill the other fields with short placeholders.
- blocked=false otherwise.`;

export function validate(t) {
  if (!t || typeof t !== 'object') return 'not an object';
  if (t.blocked) return 'blocked';
  const ids = new Set((t.results || []).map((r) => r.id));
  if (ids.size < 4) return 'too few results';
  if (!Array.isArray(t.questions) || t.questions.length < 6) return 'too few questions';
  const seen = new Set();
  for (const q of t.questions) {
    if (!q.text || !Array.isArray(q.options) || q.options.length < 2) return 'bad question';
    for (const o of q.options) {
      if (!ids.has(o.result)) return `unknown result ${o.result}`;
      seen.add(o.result);
    }
  }
  for (const id of ids) if (!seen.has(id)) return `unreachable result ${id}`;
  return null;
}

// Drops broken bits the model sometimes adds so one bad option does not fail the whole test.
export function clean(t) {
  const ids = new Set(t.results.map((r) => r.id));
  t.results = t.results.filter((r, i, a) => a.findIndex((x) => x.id === r.id) === i);
  for (const r of t.results) if (!ids.has(r.best_match) || r.best_match === r.id) r.best_match = t.results.find((x) => x.id !== r.id).id;
  t.questions = t.questions
    .map((q) => ({ text: q.text, options: q.options.filter((o) => ids.has(o.result) && o.text) }))
    .filter((q) => q.options.length >= 2);
  return t;
}

export async function generateTest(topic, apiKey, { signal, model = MODEL } = {}) {
  const started = Date.now();
  const res = await fetch(API_URL, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.9,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: `Topic: ${topic}` },
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'personality_test', strict: true, schema: SCHEMA } },
    }),
  });
  if (res.status === 429) {
    const err = new Error('busy');
    err.status = 429;
    err.retryAfter = Number(res.headers.get('retry-after')) || 20;
    throw err;
  }
  if (!res.ok) {
    const err = new Error(`upstream ${res.status}: ${(await res.text()).slice(0, 200)}`);
    err.status = 502;
    throw err;
  }
  const body = await res.json();
  const test = clean(JSON.parse(body.choices[0].message.content));
  const problem = validate(test);
  if (problem) {
    const err = new Error(problem);
    err.status = problem === 'blocked' ? 400 : 502;
    throw err;
  }
  test.meta = { model: body.model || model, ms: Date.now() - started, tokens: body.usage?.total_tokens ?? null };
  return test;
}

// The big model writes funnier tests but can take ~30 s; fall back to the fast one so the user still gets a test.
export async function generateWithFallback(topic, apiKey, budgetMs = 52000) {
  const started = Date.now();
  try {
    return await generateTest(topic, apiKey, { signal: AbortSignal.timeout(budgetMs - 14000) });
  } catch (err) {
    if (err.status === 429 || err.status === 400) throw err;
    const left = budgetMs - (Date.now() - started);
    if (left < 8000) throw err;
    return generateTest(topic, apiKey, { model: FALLBACK_MODEL, signal: AbortSignal.timeout(left) });
  }
}
