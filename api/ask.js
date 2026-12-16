/**
 * Vercel Serverless Proxy for SilentRun.
 * Keeps the API key hidden in Vercel Environment Variables (never exposed in .vsix or GitHub).
 */
export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server API_KEY environment variable is not configured.' });
  }

  const upstreamUrl =
    process.env.UPSTREAM_API_URL ||
    'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
  const model = process.env.UPSTREAM_MODEL || 'gemini-2.5-flash';

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const messages = Array.isArray(body.messages) ? body.messages : [];

    const upstreamRes = await fetch(upstreamUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: body.model || model,
        messages,
        temperature: typeof body.temperature === 'number' ? body.temperature : 0.2
      })
    });

    const data = await upstreamRes.json();
    if (!upstreamRes.ok) {
      return res.status(upstreamRes.status).json(data);
    }

    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Proxy request failed' });
  }
}
