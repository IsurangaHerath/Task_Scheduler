require('dotenv').config();

const { initializeDatabase } = require('./config/db');
const { verifyEmailConfig } = require('./services/emailService');
const { initReminderService, stopAllReminders } = require('./services/reminderService');
const { createDefaultAdmin } = require('./services/adminService');
const { createApp } = require('./app');

const startServer = async () => {
  try {
    await initializeDatabase();
    await createDefaultAdmin();
    verifyEmailConfig();
  } catch (error) {
    console.error('❌ Initialization error:', error);
    process.exit(1);
  }

  const app = createApp();
  const PORT = process.env.PORT || 5000;

  const server = app.listen(PORT, () => {
    console.log(`
  🚀 Server running in ${process.env.NODE_ENV || 'development'} mode
  📦 Port: ${PORT}
  🌐 API: http://localhost:${PORT}/api
  📊 Health: http://localhost:${PORT}/api/health
    `);

    initReminderService();
  });

  process.on('unhandledRejection', (err) => {
    console.error(`❌ Unhandled Rejection: ${err.message}`);
    server.close(() => process.exit(1));
  });

  process.on('uncaughtException', (err) => {
    console.error(`❌ Uncaught Exception: ${err.message}`);
    process.exit(1);
  });

  process.on('SIGTERM', () => {
    console.log('👋 SIGTERM received. Shutting down gracefully...');
    stopAllReminders();
    server.close(() => {
      console.log('💤 Process terminated');
      process.exit(0);
    });
  });
};

startServer();
