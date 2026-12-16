/**
 * Vercel Serverless Proxy for SilentRun.
 * Accepts the user's Bearer key if provided, or falls back to Vercel Environment Variables.
 */
function resolveUpstream(apiKey, requestedModel) {
  if (process.env.UPSTREAM_API_URL) {
    return {
      url: process.env.UPSTREAM_API_URL,
      model: requestedModel || process.env.UPSTREAM_MODEL || 'gemini-3.5-flash-lite'
    };
  }
  if (apiKey.startsWith('gsk_')) {
    return {
      url: 'https://api.groq.com/openai/v1/chat/completions',
      model: 'llama-3.3-70b-versatile'
    };
  }
  if (apiKey.startsWith('sk-or-')) {
    return {
      url: 'https://openrouter.ai/api/v1/chat/completions',
      model: requestedModel || 'openai/gpt-4o-mini'
    };
  }
  if (apiKey.startsWith('sk-')) {
    return {
      url: 'https://api.openai.com/v1/chat/completions',
      model: 'gpt-4o-mini'
    };
  }
  const geminiModel =
    !requestedModel || requestedModel === 'gpt-4o-mini' || requestedModel === 'gemini-2.5-flash'
      ? 'gemini-3.5-flash-lite'
      : requestedModel;
  return {
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    model: geminiModel
  };
}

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

  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();
  const apiKey =
    bearer || process.env.API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return res.status(401).json({ error: 'No API key provided.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const upstream = resolveUpstream(apiKey, body.model);

    const upstreamRes = await fetch(upstream.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: upstream.model,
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
