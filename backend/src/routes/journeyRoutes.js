const express = require('express');
const {
  getAllJourneys,
  createJourney,
  simulateJourneyDelay,
  deleteJourney
} = require('../controllers/journeyController');

const router = express.Router();

router.get('/', getAllJourneys);
router.post('/', createJourney);
router.patch('/:id/simulate', simulateJourneyDelay);
router.delete('/:id', deleteJourney);

module.exports = router;
