import { isValid } from './_auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  if (!(await isValid(body.password))) return res.status(401).json({ error: 'Wrong password' });
  return res.status(200).json({ ok: true });
}