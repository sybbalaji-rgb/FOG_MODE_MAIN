const { sendFogAlert } = require('../services/alertService');
const express = require('express');
const crypto = require('crypto');
const {
  getAllJourneys,
  getJourneyById,
  saveJourney,
  removeJourney,
  isUsingDynamoDB,
} = require('../repositories/journeyRepository');

const router = express.Router();

function computeRisk(bufferMinutes, transferTimeMinutes = 0, fogMultiplier = 1.0) {
  const effectiveBuffer = Number(bufferMinutes) - Number(transferTimeMinutes);
  let riskStatus = 'SAFE';
  let fogCondition = 'Clear';

  if (fogMultiplier >= 1.6) fogCondition = 'Dense Fog';
  else if (fogMultiplier >= 1.25) fogCondition = 'Moderate Fog';
  else if (fogMultiplier > 1.0) fogCondition = 'Light Mist';

  if (effectiveBuffer < 0) riskStatus = 'MISSED';
  else if (effectiveBuffer < 15) riskStatus = 'AT_RISK';
  else if (effectiveBuffer < 45) riskStatus = 'WATCH';

  return { riskStatus, fogCondition };
}

// GET /api/journeys
router.get('/', async (req, res) => {
  try {
    const journeys = await getAllJourneys();
    res.json({
      success: true,
      storage: isUsingDynamoDB() ? 'dynamodb' : 'in-memory',
      data: journeys,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/journeys
router.post('/', async (req, res) => {
  try {
    const {
      passengerName,
      trainA,
      trainB,
      trainAScheduledArrival,
      trainBScheduledDeparture,
      scheduledBufferMins = 90,
      transferTimeMinutes = 15,
    } = req.body || {};

    const fogMultiplier = 1.0;
    const bufferMinutes = Number(scheduledBufferMins);
    const { riskStatus, fogCondition } = computeRisk(
      bufferMinutes,
      transferTimeMinutes,
      fogMultiplier
    );

    const newJourney = {
      id: crypto.randomUUID(),
      passengerName: passengerName || 'Passenger',
      trainA: { ...(trainA || {}), delayMinutes: 0 },
      trainB: { ...(trainB || {}), delayMinutes: 0 },
      trainAScheduledArrival: trainAScheduledArrival || null,
      trainBScheduledDeparture: trainBScheduledDeparture || null,
      scheduledBufferMins: bufferMinutes,
      transferTimeMinutes: Number(transferTimeMinutes),
      bufferMinutes,
      fogMultiplier,
      fogCondition,
      riskStatus,
      createdAt: new Date().toISOString(),
    };

    const saved = await saveJourney(newJourney);
    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PATCH /api/journeys/:id/simulate
router.patch('/:id/simulate', async (req, res) => {
  try {
    const existing = await getJourneyById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Journey not found' });
    }

    const delayA = Number(req.body?.trainADelayMinutes ?? existing.trainA?.delayMinutes ?? 0);
    const fogMultiplier = Number(req.body?.fogMultiplier ?? existing.fogMultiplier ?? 1.0);
    const adjustedDelay = Math.round(delayA * fogMultiplier);
    const remainingBuffer = Number(existing.scheduledBufferMins || 0) - adjustedDelay;

    const { riskStatus, fogCondition } = computeRisk(
      remainingBuffer,
      existing.transferTimeMinutes || 0,
      fogMultiplier
    );

    const updated = {
      ...existing,
      trainA: { ...(existing.trainA || {}), delayMinutes: delayA },
      fogMultiplier,
      fogCondition,
      bufferMinutes: remainingBuffer,
      riskStatus,
    };

    const saved = await saveJourney(updated);
    let alertResult = null;
    if (saved.riskStatus === 'AT_RISK' || saved.riskStatus === 'MISSED') {
      alertResult = await sendFogAlert(saved);
    }

    res.json({ success: true, data: saved, alert: alertResult });
    res.json({ success: true, data: saved });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/journeys/:id
router.delete('/:id', async (req, res) => {
  try {
    const existing = await getJourneyById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Journey not found' });
    }
    await removeJourney(req.params.id);
    res.json({ success: true, message: 'Journey deleted' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;