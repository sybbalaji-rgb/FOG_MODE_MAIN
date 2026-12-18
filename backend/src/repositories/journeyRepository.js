/**
 * In-memory development storage for passenger journeys.
 *
 * All methods return Promises and mirror standard CRUD operations so this module
 * can be replaced with an AWS DynamoDB DocumentClient repository without
 * changing controller logic.
 *
 * Note: Data is held in memory only and resets when the server restarts.
 */
class InMemoryJourneyRepository {
  constructor() {
    this.store = new Map();
  }

  async findAll() {
    return Array.from(this.store.values()).map((journey) => structuredClone(journey));
  }

  async findById(id) {
    const journey = this.store.get(id);
    return journey ? structuredClone(journey) : null;
  }

  async create(journey) {
    const record = structuredClone(journey);
    this.store.set(record.id, record);
    return structuredClone(record);
  }

  async update(id, updatedJourney) {
    if (!this.store.has(id)) {
      return null;
    }
    const record = structuredClone(updatedJourney);
    this.store.set(id, record);
    return structuredClone(record);
  }

  async deleteById(id) {
    return this.store.delete(id);
  }
}

module.exports = new InMemoryJourneyRepository();
