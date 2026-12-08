import { list } from '@vercel/blob';
import { canView } from './_auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    if (!(await canView(body.password))) return res.status(401).json({ error: 'Wrong password' });

    const { blobs } = await list({ prefix: 'ppt/', limit: 500 });
    const files = blobs
      .map((b) => ({
        name: b.pathname.replace(/^ppt\//, ''),
        url: b.url,
        downloadUrl: b.downloadUrl,
        size: b.size,
        uploadedAt: b.uploadedAt
      }))
      .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ files });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
