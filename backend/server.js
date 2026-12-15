require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { checkDbHealth } = require('./config/db');
const { serveStoredFileFallback } = require('./utils/storage');

const app = express();

// Multi-origin CORS for local dev, production Vercel domain, and preview URLs
const rawOrigins = [
  process.env.CLIENT_URL,
  ...(process.env.CLIENT_URLS ? process.env.CLIENT_URLS.split(',') : []),
  'http://localhost:5173',
  'http://localhost:4173'
]
  .filter(Boolean)
  .map((o) => o.trim().replace(/\/+$/, ''));

const allowedOriginSet = new Set(rawOrigins);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true); // curl / mobile / server-to-server
      const cleanOrigin = origin.replace(/\/+$/, '');
      if (allowedOriginSet.has(cleanOrigin)) return callback(null, true);
      if (
        process.env.ALLOW_VERCEL_PREVIEWS !== 'false' &&
        /^https:\/\/[a-zA-Z0-9-]+\.vercel\.app$/.test(cleanOrigin)
      ) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded covers, e-books, and QR codes from disk, falling back to MySQL stored_files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')), serveStoredFileFallback);

// Core & upgraded API routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/institution', require('./routes/institutionRoutes'));
app.use('/api/books', require('./routes/bookRoutes'));
app.use('/api/borrowings', require('./routes/borrowingRoutes'));
app.use('/api/reservations', require('./routes/reservationRoutes'));
app.use('/api/renewals', require('./routes/renewalRoutes'));
app.use('/api/seats', require('./routes/seatRoutes'));
app.use('/api/wishlist', require('./routes/wishlistRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/reading-history', require('./routes/readingHistoryRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/recommendations', require('./routes/recommendationRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/feedback', require('./routes/feedbackRoutes'));
app.use('/api/exams', require('./routes/examRoutes'));
app.use('/api/ai', require('./routes/aiRoutes'));
app.use('/api/tracking', require('./routes/trackingRoutes'));

// Health endpoint verifying both API and MySQL database
app.get('/api/health', async (req, res) => {
  try {
    await checkDbHealth();
    res.json({
      success: true,
      message: 'E-BookNest API & MySQL database are healthy.',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      message: 'Database connection unavailable.',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
});

// Serverless Cron trigger for due-date/overdue reminders
app.get('/api/cron/reminders', async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.authorization;
  if (secret && auth !== `Bearer ${secret}`) {
    return res.status(401).json({ success: false, message: 'Unauthorized cron call.' });
  }
  const { runReminderCheck } = require('./utils/reminderJob');
  await runReminderCheck();
  res.json({ success: true, message: 'Reminder check executed.' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found.' });
});

// Central error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Something went wrong on the server.'
  });
});

if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`🚀 E-BookNest API running on http://localhost:${PORT}`);
    require('./utils/reminderJob').startReminderJob();
  });
}

module.exports = app;
