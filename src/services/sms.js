const config = require('../config');

async function sendSms(mobile, message) {
  if (!config.sms.url || !config.sms.apiKey) {
    if (!config.isProduction) {
      console.info(`[SMS skipped — provider not configured] to ${mobile}: ${message}`);
    }
    return { sent: false, skipped: true };
  }

  try {
    const response = await fetch(config.sms.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.sms.apiKey}`,
      },
      body: JSON.stringify({
        to: mobile,
        senderId: config.sms.senderId || undefined,
        message,
      }),
    });
    if (!response.ok) {
      console.error(`SMS provider returned HTTP ${response.status}`);
      return { sent: false, skipped: false };
    }
    return { sent: true, skipped: false };
  } catch (err) {
    console.error('SMS dispatch failed:', err.message);
    return { sent: false, skipped: false };
  }
}

module.exports = { sendSms };
