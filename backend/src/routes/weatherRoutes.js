const express = require('express');
const { getStationWeather, fetchWeatherByCoords } = require('../services/weatherService');

const router = express.Router();

// GET /api/weather/coords?lat=11.0168&lon=76.9558
router.get('/coords', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({
        success: false,
        error: 'Valid lat and lon query parameters are required',
      });
    }
    const weather = await fetchWeatherByCoords(lat, lon, 'Your Current Location (GPS)', 'GPS');
    res.json({ success: true, data: weather });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to fetch live GPS weather',
    });
  }
});

// GET /api/weather/:stationCode
router.get('/:stationCode', async (req, res) => {
  try {
    const weather = await getStationWeather(req.params.stationCode);
    res.json({ success: true, data: weather });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to fetch live weather',
    });
  }
});

module.exports = router;