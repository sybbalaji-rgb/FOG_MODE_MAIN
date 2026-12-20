const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  ScanCommand,
  GetCommand,
  PutCommand,
  DeleteCommand,
} = require('@aws-sdk/lib-dynamodb');

const TABLE_NAME = process.env.DYNAMODB_TABLE_NAME || 'FogModeJourneys';

const hasAwsCreds =
  Boolean(process.env.AWS_ACCESS_KEY_ID) &&
  Boolean(process.env.AWS_SECRET_ACCESS_KEY) &&
  process.env.AWS_ACCESS_KEY_ID !== 'your_access_key_here';

let docClient = null;
if (hasAwsCreds) {
  const client = new DynamoDBClient({
    region: process.env.AWS_REGION || 'ap-south-1',
  });
  docClient = DynamoDBDocumentClient.from(client);
  console.log(`[journeyRepository] Connected to AWS DynamoDB table: ${TABLE_NAME}`);
} else {
  console.log('[journeyRepository] AWS creds not set — using local in-memory store fallback.');
}

// Local fallback store when AWS credentials are not yet configured
const memoryStore = new Map();

async function getAllJourneys() {
  if (docClient) {
    const result = await docClient.send(
      new ScanCommand({ TableName: TABLE_NAME })
    );
    const items = result.Items || [];
    return items.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }
  return Array.from(memoryStore.values()).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
}

async function getJourneyById(id) {
  if (docClient) {
    const result = await docClient.send(
      new GetCommand({ TableName: TABLE_NAME, Key: { id } })
    );
    return result.Item || null;
  }
  return memoryStore.get(id) || null;
}

async function saveJourney(journey) {
  const item = {
    ...journey,
    updatedAt: new Date().toISOString(),
  };

  if (docClient) {
    await docClient.send(
      new PutCommand({ TableName: TABLE_NAME, Item: item })
    );
    return item;
  }
  memoryStore.set(item.id, item);
  return item;
}

async function removeJourney(id) {
  if (docClient) {
    await docClient.send(
      new DeleteCommand({ TableName: TABLE_NAME, Key: { id } })
    );
    return true;
  }
  return memoryStore.delete(id);
}

module.exports = {
  getAllJourneys,
  getJourneyById,
  saveJourney,
  removeJourney,
  isUsingDynamoDB: () => Boolean(docClient),
};