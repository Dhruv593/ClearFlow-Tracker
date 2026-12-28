import 'dotenv/config';
import http from 'http';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { handleFinanceChatStream } from './server/financeChatHandler.ts';
import { attachLiveTranscribeWebSocket } from './server/liveTranscribeWs.ts';
import { handleParseVoiceEntry } from './server/parseVoiceEntryHandler.ts';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  app.use(express.json({ limit: '128kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/finance-chat', async (req, res) => {
    await handleFinanceChatStream(
      {
        method: req.method,
        headers: req.headers,
        body: req.body,
      },
      res
    );
  });

  app.post('/api/parse-voice-entry', async (req, res) => {
    const result = await handleParseVoiceEntry({
      method: req.method,
      headers: req.headers,
      body: req.body,
    });
    res.status(result.status).json(result.body);
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req, res, next) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found.' });
          return;
        }
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const server = http.createServer(app);
  attachLiveTranscribeWebSocket(server);

  server.listen(port, '0.0.0.0', () => {
    console.log(`Clearflow server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
