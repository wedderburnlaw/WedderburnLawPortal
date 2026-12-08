import fs from 'fs';
import path from 'path';

// Read .env.production
const envFile = fs.readFileSync(path.join(process.cwd(), '.env.production'), 'utf-8');
const env = {};
envFile.split('\n').forEach(line => {
  const match = line.trim().match(/^([^=]+)=(.*)$/);
  if (match) {
    env[match[1]] = match[2].trim().replace(/^["']|["']$/g, '');
  }
});

const gatewayUser = env['SMS_GATEWAY_USER'];
const gatewayPass = env['SMS_GATEWAY_PASS'];

if (!gatewayUser || !gatewayPass) {
  console.error("Missing SMS_GATEWAY_USER or SMS_GATEWAY_PASS in .env.local");
  process.exit(1);
}

const credentials = Buffer.from(`${gatewayUser}:${gatewayPass}`).toString('base64');

async function registerWebhook() {
  const url = 'https://api.sms-gate.app/3rdparty/v1/webhooks';
  
  const payload = {
    id: "opt-out-webhook",
    url: "https://seventy1.net/api/sms-webhook",
    event: "sms:received"
  };

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${credentials}`
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => null);
    
    if (response.ok) {
      console.log("SUCCESS! Webhook registered:", data);
    } else {
      console.error("FAILED to register webhook:", response.status, data);
    }
  } catch (err) {
    console.error("ERROR:", err);
  }
}

registerWebhook();
