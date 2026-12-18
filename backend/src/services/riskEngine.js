const MS_PER_MINUTE = 60 * 1000;
const ROUNDING_FACTOR = 100;

const RISK_LEVELS = Object.freeze({
  SAFE: 'SAFE',
  WATCH: 'WATCH',
  AT_RISK: 'AT_RISK',
  MISSED: 'MISSED'
});

const RISK_SEVERITY_ORDER = Object.freeze([
  RISK_LEVELS.SAFE,
  RISK_LEVELS.WATCH,
  RISK_LEVELS.AT_RISK,
  RISK_LEVELS.MISSED
]);

const DEFAULT_FOG_MULTIPLIERS = Object.freeze({
  CLEAR: 1.0,
  LIGHT: 1.2,
  MODERATE: 1.35,
  DENSE: 1.5,
  SEVERE: 2.0
});

/**
 * Parses an environment variable as a finite number, falling back when unset or invalid.
 */
function parseEnvNumber(rawValue, fallback) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return fallback;
  }
  const parsed = Number(rawValue);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const DEFAULT_RISK_CONFIG = Object.freeze({
  minFogMultiplier: parseEnvNumber(process.env.MIN_FOG_MULTIPLIER, 1.0),
  maxFogMultiplier: parseEnvNumber(process.env.MAX_FOG_MULTIPLIER, 5.0),
  fogMultipliers: DEFAULT_FOG_MULTIPLIERS,
  thresholds: Object.freeze({
    safeMinBufferMinutes: parseEnvNumber(process.env.RISK_SAFE_MIN_BUFFER, 15),
    watchMinBufferMinutes: parseEnvNumber(process.env.RISK_WATCH_MIN_BUFFER, 5),
    atRiskMinBufferMinutes: parseEnvNumber(process.env.RISK_AT_RISK_MIN_BUFFER, 0)
  })
});

/**
 * Represents a client input validation failure with HTTP 400 metadata.
 */
class ValidationError extends Error {
  constructor(message, details = []) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
    this.details = details;
  }
}

function roundToTwoDecimals(value) {
  return Math.round((value + Number.EPSILON) * ROUNDING_FACTOR) / ROUNDING_FACTOR;
}

/**
 * Parses an ISO 8601 datetime string, Date object, or 24-hour HH:MM(:SS) string into a valid Date.
 */
function parseTimeInput(value, fieldName) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new ValidationError(`Invalid date provided for ${fieldName}`);
    }
    return new Date(value.getTime());
  }

  if (typeof value !== 'string' || value.trim() === '') {
    throw new ValidationError(`${fieldName} is required and must be a valid ISO timestamp or HH:MM time`);
  }

  const trimmed = value.trim();
  const timeOnlyMatch = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(trimmed);
  if (timeOnlyMatch) {
    const todayUtc = new Date().toISOString().slice(0, 10);
    const seconds = timeOnlyMatch[3] || '00';
    return new Date(`${todayUtc}T${timeOnlyMatch[1]}:${timeOnlyMatch[2]}:${seconds}.000Z`);
  }

  const parsedMs = Date.parse(trimmed);
  if (Number.isNaN(parsedMs)) {
    throw new ValidationError(`Invalid time format for ${fieldName}: "${value}"`);
  }

  return new Date(parsedMs);
}

/**
 * Validates a non-negative finite number (used for delays and transfer duration).
 */
function parseNonNegativeMinutes(value, fieldName, { required = false, defaultValue = 0 } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) {
      throw new ValidationError(`${fieldName} is required and must be a non-negative number`);
    }
    return defaultValue;
  }

  if (typeof value === 'boolean') {
    throw new ValidationError(`${fieldName} must be a non-negative number`);
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new ValidationError(`${fieldName} must be a non-negative finite number`);
  }

  return parsed;
}

function mergeConfig(customConfig = {}) {
  const customThresholds = customConfig.thresholds || {};
  const customMultipliers = customConfig.fogMultipliers || {};

  const mergedConfig = {
    minFogMultiplier: customConfig.minFogMultiplier ?? DEFAULT_RISK_CONFIG.minFogMultiplier,
    maxFogMultiplier: customConfig.maxFogMultiplier ?? DEFAULT_RISK_CONFIG.maxFogMultiplier,
    fogMultipliers: {
      ...DEFAULT_RISK_CONFIG.fogMultipliers,
      ...customMultipliers
    },
    thresholds: {
      safeMinBufferMinutes:
        customThresholds.safeMinBufferMinutes ?? DEFAULT_RISK_CONFIG.thresholds.safeMinBufferMinutes,
      watchMinBufferMinutes:
        customThresholds.watchMinBufferMinutes ?? DEFAULT_RISK_CONFIG.thresholds.watchMinBufferMinutes,
      atRiskMinBufferMinutes:
        customThresholds.atRiskMinBufferMinutes ?? DEFAULT_RISK_CONFIG.thresholds.atRiskMinBufferMinutes
    }
  };

  if (
    mergedConfig.thresholds.safeMinBufferMinutes <= mergedConfig.thresholds.watchMinBufferMinutes ||
    mergedConfig.thresholds.watchMinBufferMinutes <= mergedConfig.thresholds.atRiskMinBufferMinutes
  ) {
    throw new ValidationError(
      'Invalid risk thresholds: safeMinBufferMinutes > watchMinBufferMinutes > atRiskMinBufferMinutes is required'
    );
  }

  return mergedConfig;
}

/**
 * Resolves fog multiplier and condition label from explicit numeric multiplier and/or named preset.
 */
function resolveFogSettings(fogCondition, fogMultiplier, config) {
  let normalizedCondition = null;

  if (fogCondition !== undefined && fogCondition !== null && fogCondition !== '') {
    if (typeof fogCondition !== 'string') {
      throw new ValidationError('fogCondition must be a string');
    }
    normalizedCondition = fogCondition.trim().toUpperCase();
  }

  if (fogMultiplier !== undefined && fogMultiplier !== null && fogMultiplier !== '') {
    if (typeof fogMultiplier === 'boolean') {
      throw new ValidationError('fogMultiplier must be a valid number');
    }
    const parsedMultiplier = Number(fogMultiplier);
    if (
      !Number.isFinite(parsedMultiplier) ||
      parsedMultiplier < config.minFogMultiplier ||
      parsedMultiplier > config.maxFogMultiplier
    ) {
      throw new ValidationError(
        `fogMultiplier must be between ${config.minFogMultiplier} and ${config.maxFogMultiplier}`
      );
    }

    const matchedPreset = Object.entries(config.fogMultipliers).find(
      ([, presetValue]) => presetValue === parsedMultiplier
    );

    return {
      fogMultiplier: roundToTwoDecimals(parsedMultiplier),
      fogCondition: normalizedCondition || (matchedPreset ? matchedPreset[0] : 'CUSTOM')
    };
  }

  if (normalizedCondition) {
    const presetMultiplier = config.fogMultipliers[normalizedCondition];
    if (presetMultiplier === undefined) {
      const validConditions = Object.keys(config.fogMultipliers).join(', ');
      throw new ValidationError(
        `Unknown fogCondition "${fogCondition}". Valid options: ${validConditions}`
      );
    }
    return {
      fogMultiplier: presetMultiplier,
      fogCondition: normalizedCondition
    };
  }

  return {
    fogMultiplier: config.fogMultipliers.CLEAR,
    fogCondition: 'CLEAR'
  };
}

/**
 * Classifies remaining connection buffer (in minutes) into SAFE, WATCH, AT_RISK, or MISSED.
 */
function classifyRiskLevel(bufferMinutes, thresholds = DEFAULT_RISK_CONFIG.thresholds) {
  if (bufferMinutes >= thresholds.safeMinBufferMinutes) {
    return RISK_LEVELS.SAFE;
  }
  if (bufferMinutes >= thresholds.watchMinBufferMinutes) {
    return RISK_LEVELS.WATCH;
  }
  if (bufferMinutes >= thresholds.atRiskMinBufferMinutes) {
    return RISK_LEVELS.AT_RISK;
  }
  return RISK_LEVELS.MISSED;
}

/**
 * Returns true if the connection risk worsened between two evaluations.
 */
function hasRiskEscalated(previousRiskLevel, nextRiskLevel) {
  const prevIndex = RISK_SEVERITY_ORDER.indexOf(previousRiskLevel);
  const nextIndex = RISK_SEVERITY_ORDER.indexOf(nextRiskLevel);
  if (prevIndex === -1 || nextIndex === -1) {
    return false;
  }
  return nextIndex > prevIndex;
}

/**
 * Calculates effective arrival/departure times, remaining connection buffer, and fog-aware risk level.
 */
function calculateConnectionRisk(input, customConfig = {}) {
  if (!input || typeof input !== 'object') {
    throw new ValidationError('Risk calculation input must be a valid object');
  }

  const config = mergeConfig(customConfig);

  const scheduledArrival = parseTimeInput(input.trainAScheduledArrival, 'trainAScheduledArrival');
  const scheduledDeparture = parseTimeInput(input.trainBScheduledDeparture, 'trainBScheduledDeparture');

  const trainADelayMinutes = parseNonNegativeMinutes(input.trainADelayMinutes, 'trainADelayMinutes');
  const trainBDelayMinutes = parseNonNegativeMinutes(input.trainBDelayMinutes, 'trainBDelayMinutes');
  const transferTimeMinutes = parseNonNegativeMinutes(input.transferTimeMinutes, 'transferTimeMinutes', {
    required: true
  });

  const { fogMultiplier, fogCondition } = resolveFogSettings(
    input.fogCondition,
    input.fogMultiplier,
    config
  );

  const effectiveTrainADelayMinutes = roundToTwoDecimals(trainADelayMinutes * fogMultiplier);
  const effectiveTrainBDelayMinutes = roundToTwoDecimals(trainBDelayMinutes * fogMultiplier);

  const effectiveTrainAArrival = new Date(
    scheduledArrival.getTime() + effectiveTrainADelayMinutes * MS_PER_MINUTE
  );
  const effectiveTrainBDeparture = new Date(
    scheduledDeparture.getTime() + effectiveTrainBDelayMinutes * MS_PER_MINUTE
  );
  const earliestPassengerReadyAt = new Date(
    effectiveTrainAArrival.getTime() + transferTimeMinutes * MS_PER_MINUTE
  );

  const bufferMinutes = roundToTwoDecimals(
    (effectiveTrainBDeparture.getTime() - earliestPassengerReadyAt.getTime()) / MS_PER_MINUTE
  );

  const riskLevel = classifyRiskLevel(bufferMinutes, config.thresholds);
  const alertRecommended = riskLevel === RISK_LEVELS.AT_RISK || riskLevel === RISK_LEVELS.MISSED;

  return {
    effectiveTrainAArrival: effectiveTrainAArrival.toISOString(),
    effectiveTrainBDeparture: effectiveTrainBDeparture.toISOString(),
    bufferMinutes,
    riskLevel,
    alertRecommended,
    calculationDetails: {
      trainAScheduledArrival: scheduledArrival.toISOString(),
      trainBScheduledDeparture: scheduledDeparture.toISOString(),
      trainADelayMinutes,
      trainBDelayMinutes,
      fogCondition,
      fogMultiplier,
      effectiveTrainADelayMinutes,
      effectiveTrainBDelayMinutes,
      transferTimeMinutes,
      earliestPassengerReadyAt: earliestPassengerReadyAt.toISOString(),
      thresholds: { ...config.thresholds }
    }
  };
}

module.exports = {
  RISK_LEVELS,
  RISK_SEVERITY_ORDER,
  DEFAULT_FOG_MULTIPLIERS,
  DEFAULT_RISK_CONFIG,
  ValidationError,
  calculateConnectionRisk,
  classifyRiskLevel,
  hasRiskEscalated
};
