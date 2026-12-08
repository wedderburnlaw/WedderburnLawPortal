export default async function handler(req: any, res: any) {
  const gatewayUser = process.env.SMS_GATEWAY_USER;
  const gatewayPass = process.env.SMS_GATEWAY_PASS;

  if (!gatewayUser || !gatewayPass) {
    return res.status(500).json({ error: "Missing SMS Gateway credentials in environment variables." });
  }

  const credentials = Buffer.from(`${gatewayUser}:${gatewayPass}`).toString('base64');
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
      return res.status(200).json({ success: true, message: "Webhook successfully registered on your phone!", data });
    } else {
      return res.status(response.status).json({ success: false, error: "Failed to register", data });
    }
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}
