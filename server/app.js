const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const path = require('path');
const fs = require('fs');
const { pool } = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const taskRoutes = require('./routes/taskRoutes');
const weeklyRoutes = require('./routes/weeklyRoutes');
const adminRoutes = require('./routes/adminRoutes');
const focusRoutes = require('./routes/focusRoutes');

// Rate limiter for sensitive auth endpoints (per client IP)
const authLimiter = (max, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message },
  });

// Build the Express app (middleware + routes) without starting a listener,
// so it can be used by both server.js and the test suite.
// options.rateLimit = false disables rate limiting (used by most tests).
const createApp = ({ rateLimit: rateLimitEnabled = true } = {}) => {
  const app = express();

  // Number of reverse proxies in front of the app (Render, Nginx, ...), so req.ip and
  // rate limiting use the real client IP. Defaults to 1 in production, 0 otherwise.
  const trustProxy = process.env.TRUST_PROXY ?? (process.env.NODE_ENV === 'production' ? '1' : '0');
  app.set('trust proxy', parseInt(trustProxy, 10) || 0);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // helmet defaults + Google Fonts + blob: images (PDF/canvas export)
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
          'img-src': ["'self'", 'data:', 'blob:'],
          // The Docker image is often served over plain HTTP (localhost / LAN); don't force HTTPS
          'upgrade-insecure-requests': null,
        },
      },
      // The API is called cross-origin by the Netlify client
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  const defaultOrigins = ['http://localhost:5173', 'https://task-scheduler-client.netlify.app'];
  const envOrigins = (process.env.CLIENT_URL || '').split(',').map(s => s.trim()).filter(Boolean);
  const allowedOrigins = [...envOrigins, ...defaultOrigins].map(o => o.toLowerCase().replace(/\/+$/, ''));

  app.use(cors({
    origin: (origin, callback) => {
      const isDev = process.env.NODE_ENV !== 'production';
      const normalized = origin ? origin.toLowerCase().replace(/\/+$/, '') : origin;
      if (!origin || isDev || allowedOrigins.includes(normalized)) {
        callback(null, true);
      } else {
        console.error(`❌ CORS blocked origin: ${origin}`);
        callback(new Error(`Not allowed by CORS: ${origin}`));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  }));

  if (rateLimitEnabled) {
    const loginLimiter = authLimiter(20, 'Too many attempts. Please try again in 15 minutes.');
    const resetLimiter = authLimiter(5, 'Too many password reset requests. Please try again in 15 minutes.');
    app.use('/api/auth/login', loginLimiter);
    app.use('/api/auth/register', loginLimiter);
    app.use('/api/auth/forgot-password', resetLimiter);
    app.use('/api/auth/reset-password', resetLimiter);
  }

  app.use('/api/auth', authRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/weekly', weeklyRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/focus', focusRoutes);

  // Health check: also verifies the database is reachable (503 if not)
  app.get('/api/health', async (req, res) => {
    let database = 'up';
    let timer;
    try {
      await Promise.race([
        pool.query('SELECT 1'),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), 3000);
        }),
      ]);
    } catch {
      database = 'down';
    } finally {
      clearTimeout(timer);
    }

    res.status(database === 'up' ? 200 : 503).json({
      success: database === 'up',
      message: database === 'up' ? 'Server is running' : 'Database unavailable',
      database,
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development'
    });
  });

  app.get('/api', (req, res) => {
    res.json({
      success: true,
      message: 'Task Scheduler API',
      version: '1.0.0',
      endpoints: {
        auth: {
          register: 'POST /api/auth/register',
          login: 'POST /api/auth/login',
          logout: 'POST /api/auth/logout',
          me: 'GET /api/auth/me',
          profile: 'PUT /api/auth/profile',
          password: 'PUT /api/auth/password',
          settings: 'GET/PUT /api/auth/settings'
        },
        tasks: {
          all: 'GET /api/tasks',
          today: 'GET /api/tasks/today',
          upcoming: 'GET /api/tasks/upcoming',
          completed: 'GET /api/tasks/completed',
          stats: 'GET /api/tasks/stats',
          calendar: 'GET /api/tasks/calendar',
          create: 'POST /api/tasks',
          update: 'PUT /api/tasks/:id',
          delete: 'DELETE /api/tasks/:id',
          toggleComplete: 'PATCH /api/tasks/:id/complete',
          reorder: 'PUT /api/tasks/reorder'
        }
      }
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const clientDistPath = path.join(__dirname, '../client/dist');
    if (fs.existsSync(clientDistPath)) {
      app.use(express.static(clientDistPath));

      app.get('*', (req, res) => {
        res.sendFile(path.join(clientDistPath, 'index.html'));
      });
    } else {
      console.log('⚠️ Client dist not found at', clientDistPath, '- static serving disabled');
    }
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
};

module.exports = { createApp };
