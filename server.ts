import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  handleAnalyzeMessage,
  handleAnalyzeUrl,
  handleAnalyzeVoice,
  handleHealth,
  handleUrlScanStatus,
} from './server-lib/handlers';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  const smallJsonParser = express.json({ limit: '64kb' });
  const voiceJsonParser = express.json({ limit: '4600kb' });

  const jsonErrorHandler: express.ErrorRequestHandler = (err, _req, res, next) => {
    const typedErr = err as Error & { status?: number; type?: string };
    if (typedErr?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    if (typedErr?.type === 'entity.too.large') {
      res.status(413).json({
        error: 'Request payload exceeds the maximum allowed size.',
      });
      return;
    }
    next(err);
  };

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // API Routes
  app.get('/api/health', (req, res) => {
    void handleHealth(req, res);
  });

  app.post(
    '/api/analyze-message',
    smallJsonParser,
    jsonErrorHandler,
    (req: express.Request, res: express.Response) => {
      void handleAnalyzeMessage(req, res);
    }
  );

  app.post(
    '/api/analyze-url',
    smallJsonParser,
    jsonErrorHandler,
    (req: express.Request, res: express.Response) => {
      void handleAnalyzeUrl(req, res);
    }
  );

  app.post(
    '/api/analyze-voice',
    voiceJsonParser,
    jsonErrorHandler,
    (req: express.Request, res: express.Response) => {
      void handleAnalyzeVoice(req, res);
    }
  );

  app.get('/api/urlscan-status', (req, res) => {
    void handleUrlScanStatus(req, res);
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite middleware in dev, static assets in production
  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PAUSE AI server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
