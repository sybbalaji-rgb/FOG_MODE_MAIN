const crypto = require('crypto');
const journeyRepository = require('../repositories/journeyRepository');
const {
  ValidationError,
  calculateConnectionRisk,
  hasRiskEscalated
} = require('../services/riskEngine');
const { getStationWeather } = require('../services/weatherService');

function requireNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ValidationError(`${fieldName} is required and must be a non-empty string`);
  }
  return value.trim();
}

function parseOptionalString(value, fieldName, fallback = null) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ValidationError(`${fieldName} must be a non-empty string`);
  }
  return value.trim();
}

/**
 * Normalizes both nested ({ trainA: {...}, trainB: {...} }) and flat request bodies.
 */
function normalizeCreatePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('Request body must be a JSON object');
  }

  const rawTrainA = typeof body.trainA === 'object' && body.trainA !== null ? body.trainA : {};
  const rawTrainB = typeof body.trainB === 'object' && body.trainB !== null ? body.trainB : {};

  const trainANumber = requireNonEmptyString(
    typeof body.trainA === 'string'
      ? body.trainA
      : rawTrainA.trainNumber ?? rawTrainA.number ?? body.trainANumber,
    'trainA.trainNumber'
  );
  const trainBNumber = requireNonEmptyString(
    typeof body.trainB === 'string'
      ? body.trainB
      : rawTrainB.trainNumber ?? rawTrainB.number ?? body.trainBNumber,
    'trainB.trainNumber'
  );

  return {
    passengerName: parseOptionalString(body.passengerName, 'passengerName', 'Passenger'),
    trainA: {
      trainNumber: trainANumber,
      station: parseOptionalString(
        rawTrainA.station ?? rawTrainA.to ?? body.trainAStation,
        'trainA.station'
      ),
      from: parseOptionalString(rawTrainA.from, 'trainA.from'),
      to: parseOptionalString(rawTrainA.to, 'trainA.to'),
      scheduledArrival: rawTrainA.scheduledArrival ?? body.trainAScheduledArrival,
      delayMinutes:
        rawTrainA.delayMinutes ?? rawTrainA.delay ?? body.trainADelayMinutes ?? body.trainADelay ?? 0
    },
    trainB: {
      trainNumber: trainBNumber,
      station: parseOptionalString(
        rawTrainB.station ?? rawTrainB.from ?? body.trainBStation,
        'trainB.station'
      ),
      from: parseOptionalString(rawTrainB.from, 'trainB.from'),
      to: parseOptionalString(rawTrainB.to, 'trainB.to'),
      scheduledDeparture: rawTrainB.scheduledDeparture ?? body.trainBScheduledDeparture,
      delayMinutes:
        rawTrainB.delayMinutes ?? rawTrainB.delay ?? body.trainBDelayMinutes ?? body.trainBDelay ?? 0
    },
    transferTimeMinutes: body.transferTimeMinutes ?? body.transferTime,
    fogCondition: body.fogCondition,
    fogMultiplier: body.fogMultiplier
  };
}

function buildJourneyRecord({
  id,
  passengerName,
  trainA,
  trainB,
  riskResult,
  liveWeather = null,
  previousRiskLevel = null,
  createdAt,
  updatedAt
}) {
  const { calculationDetails } = riskResult;
  const riskEscalated = previousRiskLevel
    ? hasRiskEscalated(previousRiskLevel, riskResult.riskLevel)
    : false;

  return {
    id,
    passengerName,
    trainA: {
      trainNumber: trainA.trainNumber,
      station: trainA.station,
      from: trainA.from || null,
      to: trainA.to || trainA.station || null,
      scheduledArrival: calculationDetails.trainAScheduledArrival,
      delayMinutes: calculationDetails.trainADelayMinutes,
      effectiveDelayMinutes: calculationDetails.effectiveTrainADelayMinutes,
      effectiveArrival: riskResult.effectiveTrainAArrival
    },
    trainB: {
      trainNumber: trainB.trainNumber,
      station: trainB.station,
      from: trainB.from || trainB.station || null,
      to: trainB.to || null,
      scheduledDeparture: calculationDetails.trainBScheduledDeparture,
      delayMinutes: calculationDetails.trainBDelayMinutes,
      effectiveDelayMinutes: calculationDetails.effectiveTrainBDelayMinutes,
      effectiveDeparture: riskResult.effectiveTrainBDeparture
    },
    transferTimeMinutes: calculationDetails.transferTimeMinutes,
    fogCondition: calculationDetails.fogCondition,
    fogMultiplier: calculationDetails.fogMultiplier,
    liveWeather,
    bufferMinutes: riskResult.bufferMinutes,
    riskStatus: riskResult.riskLevel,
    alertState: {
      shouldAlert: riskResult.alertRecommended,
      riskEscalated,
      previousRiskLevel,
      currentRiskLevel: riskResult.riskLevel
    },
    calculationDetails,
    createdAt,
    updatedAt
  };
}

/**
 * GET /api/journeys
 * Retrieves all stored journeys and their current risk statuses.
 */
async function getAllJourneys(req, res) {
  const journeys = await journeyRepository.findAll();
  res.status(200).json({
    success: true,
    count: journeys.length,
    data: journeys
  });
}

/**
 * POST /api/journeys
 * Creates a new passenger journey and computes initial connection risk
 * using real-time Open-Meteo weather/fog data when no manual fog override is passed.
 */
async function createJourney(req, res) {
  const normalized = normalizeCreatePayload(req.body);

  let fogCondition = normalized.fogCondition;
  let fogMultiplier = normalized.fogMultiplier;
  let liveWeather = null;

  const junctionStation =
    normalized.trainA.to ||
    normalized.trainA.station ||
    normalized.trainB.from ||
    normalized.trainB.station ||
    'NDLS';

  // Fetch real-time fog data from Open-Meteo unless user explicitly overrides fog
  if (fogCondition === undefined && fogMultiplier === undefined) {
    try {
      liveWeather = await getStationWeather(junctionStation);
      fogCondition = liveWeather.fog?.level || 'CLEAR';
      fogMultiplier = liveWeather.fog?.multiplier ?? 1.0;
    } catch (weatherErr) {
      console.warn(
        `Live weather fetch failed for "${junctionStation}", defaulting to CLEAR:`,
        weatherErr.message
      );
    }
  }

  const riskResult = calculateConnectionRisk({
    trainAScheduledArrival: normalized.trainA.scheduledArrival,
    trainADelayMinutes: normalized.trainA.delayMinutes,
    trainBScheduledDeparture: normalized.trainB.scheduledDeparture,
    trainBDelayMinutes: normalized.trainB.delayMinutes,
    transferTimeMinutes: normalized.transferTimeMinutes,
    fogCondition,
    fogMultiplier
  });

  const now = new Date().toISOString();
  const journey = buildJourneyRecord({
    id: crypto.randomUUID(),
    passengerName: normalized.passengerName,
    trainA: normalized.trainA,
    trainB: normalized.trainB,
    riskResult,
    liveWeather,
    createdAt: now,
    updatedAt: now
  });

  const saved = await journeyRepository.create(journey);

  res.status(201).json({
    success: true,
    data: saved
  });
}

/**
 * PATCH /api/journeys/:id/simulate
 * Updates Train A/B delays and fog conditions, then recalculates connection risk.
 */
async function simulateJourneyDelay(req, res) {
  const { id } = req.params;
  const existing = await journeyRepository.findById(id);

  if (!existing) {
    return res.status(404).json({
      success: false,
      error: `Journey with ID "${id}" not found`
    });
  }

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('Simulation payload must be a JSON object');
  }

  const rawTrainADelay =
    body.trainADelayMinutes ?? body.trainADelay ?? body.trainA?.delayMinutes ?? body.trainA?.delay;
  const rawTrainBDelay =
    body.trainBDelayMinutes ?? body.trainBDelay ?? body.trainB?.delayMinutes ?? body.trainB?.delay;
  const hasFogCondition = body.fogCondition !== undefined;
  const hasFogMultiplier = body.fogMultiplier !== undefined;

  if (
    rawTrainADelay === undefined &&
    rawTrainBDelay === undefined &&
    !hasFogCondition &&
    !hasFogMultiplier
  ) {
    throw new ValidationError(
      'Provide at least one field to simulate: trainADelayMinutes, trainBDelayMinutes, fogCondition, or fogMultiplier'
    );
  }

  const nextFogCondition =
    hasFogCondition || hasFogMultiplier ? body.fogCondition : existing.fogCondition;
  const nextFogMultiplier =
    hasFogCondition || hasFogMultiplier ? body.fogMultiplier : existing.fogMultiplier;

  const riskResult = calculateConnectionRisk({
    trainAScheduledArrival: existing.trainA.scheduledArrival,
    trainADelayMinutes: rawTrainADelay !== undefined ? rawTrainADelay : existing.trainA.delayMinutes,
    trainBScheduledDeparture: existing.trainB.scheduledDeparture,
    trainBDelayMinutes: rawTrainBDelay !== undefined ? rawTrainBDelay : existing.trainB.delayMinutes,
    transferTimeMinutes: existing.transferTimeMinutes,
    fogCondition: nextFogCondition,
    fogMultiplier: nextFogMultiplier
  });

  const updatedJourney = buildJourneyRecord({
    id: existing.id,
    passengerName: existing.passengerName,
    trainA: existing.trainA,
    trainB: existing.trainB,
    riskResult,
    liveWeather: existing.liveWeather || null,
    previousRiskLevel: existing.riskStatus,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString()
  });

  const saved = await journeyRepository.update(id, updatedJourney);

  return res.status(200).json({
    success: true,
    data: saved
  });
}

/**
 * DELETE /api/journeys/:id
 * Deletes a stored journey by ID.
 */
async function deleteJourney(req, res) {
  const { id } = req.params;
  const deleted = await journeyRepository.deleteById(id);

  if (!deleted) {
    return res.status(404).json({
      success: false,
      error: `Journey with ID "${id}" not found`
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Journey deleted successfully',
    data: { id }
  });
}

module.exports = {
  getAllJourneys,
  createJourney,
  simulateJourneyDelay,
  deleteJourney
};