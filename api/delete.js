import { del } from '@vercel/blob';
import { isValid } from './_auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!(await isValid(body.password))) return res.status(401).json({ error: 'Wrong password' });

    let ok = false;
    try {
      const u = new URL(body.url);
      ok = u.hostname.endsWith('.blob.vercel-storage.com') && u.pathname.startsWith('/ppt/');
    } catch {}
    if (!ok) return res.status(400).json({ error: 'Invalid file' });

    await del(body.url);
    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
