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

  app.use((err: Error & { status?: number; type?: string }, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && (err.type === 'entity.parse.failed' || err.type === 'entity.too.large')) {
      const status = err.type === 'entity.too.large' ? 413 : 400;
      const message =
        err.type === 'entity.too.large'
          ? 'Request payload is too large.'
          : 'Invalid JSON request payload.';
      res.status(status).json({ error: message });
      return;
    }
    if (req.path.startsWith('/api/')) {
      res.status(500).json({ error: 'Unexpected server error.' });
      return;
    }
    next(err);
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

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

  const resolveOrigin = (req: express.Request): string => {
    const envOrigin = process.env.APP_URL?.trim();
    if (envOrigin) {
      try {
        return new URL(envOrigin).origin;
      } catch {
        // fall through to request headers
      }
    }
    const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const proto = rawProto === 'http' || rawProto === 'https' ? rawProto : 'https';
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim();
    if (/^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost)) {
      return `${proto}://${rawHost}`;
    }
    return `http://localhost:${port}`;
  };

  const PROD_ORIGIN = 'https://clearflow-budget-tracker.vercel.app';
  const OG_IMAGE_PATH = '/og-preview.jpg?v=3';

  const injectSocialUrls = (html: string, req: express.Request): string => {
    const origin = resolveOrigin(req);
    const safePath = /^\/[a-zA-Z0-9/_-]*$/.test(req.path) ? req.path : '/';
    const canonicalUrl = `${origin}${safePath}`;
    const ogImageUrl = `${origin}${OG_IMAGE_PATH}`;
    return html
      .replaceAll(`${PROD_ORIGIN}${OG_IMAGE_PATH}`, ogImageUrl)
      .replaceAll(`${PROD_ORIGIN}/`, canonicalUrl);
  };

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.use(async (req, res, next) => {
      if (req.path.startsWith('/api/') || req.method !== 'GET') {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(import.meta.dirname, 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        res
          .status(200)
          .set({ 'Content-Type': 'text/html' })
          .end(injectSocialUrls(transformed, req));
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    const distIndexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
      app.use((req, res, next) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found.' });
          return;
        }
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          next();
          return;
        }
        if (fs.existsSync(distIndexPath)) {
          const rawHtml = fs.readFileSync(distIndexPath, 'utf-8');
          res
            .status(200)
            .set({ 'Content-Type': 'text/html' })
            .send(injectSocialUrls(rawHtml, req));
          return;
        }
        next();
      });
    }
  }

  // Final safety handler so unexpected errors on /api never leak HTML stack traces
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.path.startsWith('/api/') && !res.headersSent) {
      res.status(500).json({ error: 'Unexpected server error.' });
      return;
    }
    next(err);
  });

  const server = http.createServer(app);
  attachLiveTranscribeWebSocket(server);

  server.listen(port, '0.0.0.0', () => {
    console.log(`Clearflow server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
