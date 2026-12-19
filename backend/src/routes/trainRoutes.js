const express = require('express');
const { getLiveTrainStatus } = require('../services/trainService');

const router = express.Router();

// Supports: GET /api/trains/live?trainNo=12676&startDay=0
router.get('/live', async (req, res) => {
  try {
    const trainNo = req.query.trainNo || req.query.trainNumber;
    const startDay = req.query.startDay ?? 0;

    if (!trainNo) {
      return res.status(400).json({ success: false, error: 'trainNo is required' });
    }

    const data = await getLiveTrainStatus(trainNo, startDay);
    res.json({ success: true, data });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      error: err.message || 'Failed to fetch live train status',
    });
  }
});

// Supports: GET /api/trains/12676/status?startDay=0 (used by Live Route Map UI)
router.get('/:trainNumber/status', async (req, res) => {
  try {
    const trainNo = req.params.trainNumber;
    const startDay = req.query.startDay ?? 0;

    const data = await getLiveTrainStatus(trainNo, startDay);
    res.json({ success: true, data });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      error: err.message || 'Failed to fetch live train status',
    });
  }
});

// Supports: GET /api/trains/12676?startDay=0
router.get('/:trainNumber', async (req, res) => {
  try {
    const trainNo = req.params.trainNumber;
    const startDay = req.query.startDay ?? 0;

    const data = await getLiveTrainStatus(trainNo, startDay);
    res.json({ success: true, data });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      error: err.message || 'Failed to fetch live train status',
    });
  }
});

module.exports = router;