// Vercel serverless function: proxies Gemini generateContent so the API key stays on the server.
// Env: GEMINI_API_KEY (required), GEMINI_MODEL (optional, default gemini-2.5-flash).
const MAX_BYTES = 400000;
async function callGemini(model, key, body) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) });
}
module.exports = async function handler(req, res) {
  const key = process.env.GEMINI_API_KEY; const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(key ? 200 : 503).json({ ok: !!key, provider: 'gemini', model: model });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!key) return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server' });
  let body = req.body;
  try { if (typeof body === 'string') body = JSON.parse(body); } catch (e) { return res.status(400).json({ error: 'Invalid JSON' }); }
  if (!body || !Array.isArray(body.contents)) return res.status(400).json({ error: 'contents[] required' });
  const clean = { contents: body.contents, tools: body.tools, systemInstruction: body.systemInstruction, generationConfig: body.generationConfig };
  if (JSON.stringify(clean).length > MAX_BYTES) return res.status(413).json({ error: 'Request too large' });
  try {
    let r = await callGemini(model, key, clean);
    if (r.status === 404 && model !== 'gemini-flash-latest') r = await callGemini('gemini-flash-latest', key, clean);
    const j = await r.json().catch(() => ({ error: { message: 'Bad response from Gemini' } }));
    return res.status(r.status).json(j);
  } catch (e) { return res.status(502).json({ error: 'Upstream error: ' + e.message }); }
};
