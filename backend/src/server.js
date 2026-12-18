const express = require('express');
const cors = require('cors');
require('dotenv').config();

const journeyRoutes = require('./routes/journeyRoutes');
const { ValidationError } = require('./services/riskEngine');

const app = express();
const PORT = process.env.PORT || 5000;
const ALLOWED_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: ALLOWED_ORIGIN,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Fog Mode Backend API',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/journeys', journeyRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `Route ${req.method} ${req.originalUrl} not found`
  });
});

app.use((err, req, res, next) => {
  if (err instanceof ValidationError) {
    return res.status(err.statusCode).json({
      success: false,
      error: err.message,
      ...(err.details && err.details.length > 0 ? { details: err.details } : {})
    });
  }

  if (err instanceof SyntaxError && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: 'Invalid JSON payload'
    });
  }

  console.error('Unhandled server error:', err);
  return res.status(err.statusCode || 500).json({
    success: false,
    error: 'Internal server error'
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 Fog Mode backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;