import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import aiRoutes from './routes/ai.js';
import itemsRoutes from './routes/items.js';
import notificationsRoutes from './routes/notifications.js';
import preferencesRoutes from './routes/preferences.js';
import remindersRoutes from './routes/reminders.js';
import adminRoutes from './routes/admin.js';
import { startReminderCron } from './jobs/reminderCron.js';
import { isSupabaseConfigured } from './config/supabase.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const allowedOrigins = new Set(
  [CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'].filter(Boolean)
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin) || /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'expirex-server',
    supabaseConfigured: isSupabaseConfigured,
    geminiConfigured: Boolean(
      process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.includes('your-gemini-api-key')
    ),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/ai', aiRoutes);
app.use('/api/items', itemsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/preferences', preferencesRoutes);
app.use('/api/reminders', remindersRoutes);
app.use('/api/admin', adminRoutes);

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found.` });
});

app.use((err, _req, res, _next) => {
  console.error('[Server] Unhandled error:', err);
  res.status(err.statusCode || 500).json({
    error: err.message || 'Internal server error.',
  });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`[ExpireX Server] Listening on http://localhost:${PORT}`);
    startReminderCron();
  });
}

export default app;
