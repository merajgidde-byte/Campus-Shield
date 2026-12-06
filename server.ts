import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applySecurityHeaders } from './server/lib/security.ts';
import {
  handleAnalyzeHttp,
  handleHealthHttp,
  handleVerifyUrlHttp,
} from './server/lib/handlers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function createServer() {
  const app = express();
  app.disable('x-powered-by');

  // Apply baseline security headers across routes
  app.use((req, res, next) => {
    applySecurityHeaders(res, req.path.startsWith('/api/'));
    next();
  });

  // API Routes (parsed directly inside hardened handlers with strict size caps)
  app.all('/api/health', async (req, res) => {
    await handleHealthHttp(req, res);
  });

  app.all('/api/analyze', async (req, res) => {
    await handleAnalyzeHttp(req, res);
  });

  app.all('/api/verify-url', async (req, res) => {
    await handleVerifyUrlHttp(req, res);
  });

  // Reject unknown API routes cleanly as JSON rather than falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({
      apiVersion: '1.0',
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found.',
        correlationId: 'none',
        retryable: false,
      },
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.info(`Campus Suspicious SMS Analyzer listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
