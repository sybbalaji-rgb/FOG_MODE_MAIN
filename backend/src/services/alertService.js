const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');

const SNS_TOPIC_ARN = process.env.AWS_SNS_TOPIC_ARN;
const hasAwsCreds =
  Boolean(process.env.AWS_ACCESS_KEY_ID) &&
  Boolean(process.env.AWS_SECRET_ACCESS_KEY) &&
  process.env.AWS_ACCESS_KEY_ID !== 'your_access_key_here';

let snsClient = null;
if (hasAwsCreds && SNS_TOPIC_ARN) {
  snsClient = new SNSClient({ region: process.env.AWS_REGION || 'ap-south-1' });
  console.log(`[alertService] Connected to AWS SNS topic: ${SNS_TOPIC_ARN}`);
} else {
  console.log('[alertService] AWS SNS not configured — running in preview log mode.');
}

async function sendFogAlert(journey) {
  if (!journey) return { sent: false, mode: 'none' };

  const message =
    `[FOG MODE ALERT] ${journey.riskStatus}\n` +
    `Passenger: ${journey.passengerName}\n` +
    `Connection: ${journey.trainA?.trainNumber} -> ${journey.trainB?.trainNumber}\n` +
    `Junction: ${journey.trainA?.to || 'N/A'}\n` +
    `Remaining Buffer: ${journey.bufferMinutes} mins\n` +
    `Fog: ${journey.fogCondition} (${journey.fogMultiplier}x)`;

  if (snsClient) {
    const res = await snsClient.send(
      new PublishCommand({
        TopicArn: SNS_TOPIC_ARN,
        Subject: `Fog Mode Alert: ${journey.riskStatus} (${journey.trainA?.trainNumber} -> ${journey.trainB?.trainNumber})`,
        Message: message,
      })
    );
    return { sent: true, mode: 'sns', messageId: res.MessageId };
  }

  console.log('[alertService] (Preview Alert)\n' + message);
  return { sent: false, mode: 'preview', message };
}

module.exports = { sendFogAlert };