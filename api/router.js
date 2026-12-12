// Fonction Vercel unique : toutes les routes /api/* y sont réécrites (voir vercel.json).
import { handle } from './_lib/music.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const url = new URL(req.url, 'http://x');
  const path = String(req.query?.path || url.pathname.replace(/^\/api\/?/, '')).replace(/\/+$/, '');
  const query = Object.fromEntries(url.searchParams);

  try {
    const data = await handle(path, query);
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=3600');
    res.status(200).json(data);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Erreur serveur' });
  }
}
