import { handleUpload } from '@vercel/blob/client';
import { isValid } from './_auth.js';

const ALLOWED = /\.(pptx?|ppsx?|pdf)$/i;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

    const json = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!(await isValid(clientPayload))) throw new Error('Wrong password');
        if (!ALLOWED.test(pathname)) {
          throw new Error('Only PPT, PPTX, PPS, PPSX or PDF files are allowed');
        }
        return {
          addRandomSuffix: false,
          allowOverwrite: true,
          maximumSizeInBytes: 200 * 1024 * 1024
        };
      },
      onUploadCompleted: async () => {}
    });

    return res.status(200).json(json);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}
