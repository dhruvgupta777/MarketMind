import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import { requireAuth } from './modules/auth/auth.middleware.js';
import { authRouter } from './routes/auth.routes.js';
import { financeRouter } from './routes/finance.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { integrationsRouter } from './routes/integrations.routes.js';
import { marketRouter } from './routes/market.routes.js';
import { newsRouter } from './routes/news.routes.js';
import { researchRouter } from './routes/research.routes.js';
import { screenerRouter } from './routes/screener.routes.js';
import { sentimentRouter } from './routes/sentiment.routes.js';
import { smartMoneyRouter } from './routes/smartMoney.routes.js';
import { stocksRouter } from './routes/stocks.routes.js';
import { technicalRouter } from './routes/technical.routes.js';

const clientDistPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../client/dist',
);

export function createApp(): Express {
  const app = express();
  const serveClient = env.NODE_ENV === 'production';

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(requestLogger);

  if (!serveClient) {
    app.get('/', (_req, res) => {
      res.status(200).json({
        ok: true,
        name: 'MarketMind API',
        version: '0.2.0',
        routes: [
          '/api/health',
          '/api/market',
          '/api/stocks',
          '/api/stocks/:symbol',
          '/api/finance',
          '/api/technical',
          '/api/smart-money',
          '/api/news',
          '/api/sentiment',
          '/api/research',
          '/api/integrations/registry',
        ],
      });
    });
  }

  app.use('/api', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/market', requireAuth, marketRouter);
  app.use('/api/stocks', requireAuth, stocksRouter);
  app.use('/api/finance', requireAuth, financeRouter);
  app.use('/api/technical', requireAuth, technicalRouter);
  app.use('/api/smart-money', requireAuth, smartMoneyRouter);
  app.use('/api/news', requireAuth, newsRouter);
  app.use('/api/sentiment', requireAuth, sentimentRouter);
  app.use('/api/research', requireAuth, researchRouter);
  app.use('/api/screener', requireAuth, screenerRouter);
  app.use('/api/integrations', requireAuth, integrationsRouter);

  if (serveClient) {
    app.use(express.static(clientDistPath, { index: false }));
    app.get('*', (req, res, next) => {
      if (req.path === '/api' || req.path.startsWith('/api/')) {
        next();
        return;
      }

      res.sendFile(path.join(clientDistPath, 'index.html'), (error) => {
        if (error) next(error);
      });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
