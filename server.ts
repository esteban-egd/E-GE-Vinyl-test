// Serveur local : API (/api/*) + Vite en dev, fichiers statiques de dist/ en production.
import express from 'express';
import path from 'node:path';
import { handle } from './api/_lib/music.js';

const PORT = Number(process.env.PORT) || 3000;

async function start() {
  const app = express();

  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  app.get('/api/:route', async (req, res) => {
    try {
      res.json(await handle(req.params.route, req.query));
    } catch (e: any) {
      res.status(e.status || 500).json({ error: e.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const dist = path.join(process.cwd(), 'dist');
    app.use(express.static(dist));
    app.get('*all', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.listen(PORT, '0.0.0.0', () => console.log(`E-GE Vinyl → http://localhost:${PORT}`));
}

start();
