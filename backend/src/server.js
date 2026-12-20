const dotenv = require('dotenv');
dotenv.config(); // <-- Must run BEFORE importing routes/repositories

const express = require('express');
const cors = require('cors');
const journeyRoutes = require('./routes/journeyRoutes');
const weatherRoutes = require('./routes/weatherRoutes');
const assistantRoutes = require('./routes/assistantRoutes');
const trainRoutes = require('./routes/trainRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    service: 'Fog Mode Backend API',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/journeys', journeyRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/assistant', assistantRoutes);
app.use('/api/trains', trainRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal Server Error',
  });
});

app.listen(PORT, () => {
  console.log(`Fog Mode backend running on http://localhost:${PORT}`);
});