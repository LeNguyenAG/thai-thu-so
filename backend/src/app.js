import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler, notFoundHandler } from './utils/http.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDistDir = path.resolve(__dirname, '../../frontend/dist');
const frontendIndexFile = path.join(frontendDistDir, 'index.html');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));

const allowedOrigins = env.FRONTEND_URL.split(',').map((item) => item.trim()).filter(Boolean);
app.use(cors({
  origin: allowedOrigins.includes('*') ? true : allowedOrigins,
  credentials: true,
}));
app.use(express.json({ limit: '512kb' }));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/api', routes);

// Phục vụ sẵn bản build Frontend cùng 1 tên miền khi deploy production (0 độ trễ CORS + cùng wss://!)
if (fs.existsSync(frontendIndexFile)) {
  app.use(express.static(frontendDistDir, { maxAge: '1h', index: false }));
  app.get(/^\/(?!api\/|ws\b).*/, (req, res) => {
    res.sendFile(frontendIndexFile);
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
