// Vercel serverless function: proxies Gemini generateContent so the API key stays on the server.
// Env: GEMINI_API_KEY (required), GEMINI_MODEL (optional, default gemini-flash-lite-latest).
// If a model is busy (429/500/503), unavailable (404) or slow (20 s), the next model is tried; the whole call is capped at 40 s.
const MAX_BYTES = 400000;
const FALLBACKS = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];
const PER_MODEL_MS = 20000, TOTAL_MS = 40000;
async function callGemini(model, key, body, ms) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try { return await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body), signal: ac.signal }); }
  finally { clearTimeout(t); }
}
module.exports = async function handler(req, res) {
  const key = process.env.GEMINI_API_KEY; const model = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(key ? 200 : 503).json({ ok: !!key, provider: 'gemini', model: model });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!key) return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server' });
  let body = req.body;
  try { if (typeof body === 'string') body = JSON.parse(body); } catch (e) { return res.status(400).json({ error: 'Invalid JSON' }); }
  if (!body || !Array.isArray(body.contents)) return res.status(400).json({ error: 'contents[] required' });
  const clean = { contents: body.contents, tools: body.tools, systemInstruction: body.systemInstruction, generationConfig: body.generationConfig };
  if (JSON.stringify(clean).length > MAX_BYTES) return res.status(413).json({ error: 'Request too large' });
  const models = [model].concat(FALLBACKS.filter(function (m) { return m !== model; }));
  let last = null; const start = Date.now();
  for (const m of models) {
    const left = TOTAL_MS - (Date.now() - start); if (left < 2000) break;
    try {
      const r = await callGemini(m, key, clean, Math.min(PER_MODEL_MS, left));
      const j = await r.json().catch(() => ({ error: { message: 'Bad response from Gemini' } }));
      if (r.status >= 200 && r.status < 300) { res.setHeader('X-Gemini-Model', m); return res.status(200).json(j); }
      last = { status: r.status, body: j };
      if (![404, 429, 500, 503].includes(r.status)) break; // e.g. 400 bad request or 403 bad key: don't retry
    } catch (e) { last = e && e.name === 'AbortError' ? { status: 504, body: { error: { message: 'Gemini model ' + m + ' timed out' } } } : { status: 502, body: { error: { message: 'Upstream error: ' + e.message } } }; }
  }
  if (!last) last = { status: 504, body: { error: { message: 'Gemini did not respond in time' } } };
  return res.status(last.status).json(last.body);
};
