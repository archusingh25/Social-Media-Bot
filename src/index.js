import express from 'express';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { initializeCronScheduler } from './scheduler/cronScheduler.js';
import postRoutes from './routes/posts.js';
import { mkdir } from 'fs/promises';

// Create necessary directories
await mkdir('./data', { recursive: true }).catch(() => {});
await mkdir('./logs', { recursive: true }).catch(() => {});

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// API routes
app.use('/api/posts', postRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({
    success: false,
    error: 'Internal server error',
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
  });
});

// Initialize cron scheduler
initializeCronScheduler();

// Start server
const PORT = config.server.port;
app.listen(PORT, () => {
  logger.info(`🚀 Social Media Bot server running on port ${PORT}`);
  logger.info(`Environment: ${config.server.env}`);
  logger.info(`API available at: http://localhost:${PORT}/api`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

