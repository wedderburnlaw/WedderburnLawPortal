const url = 'http://192.168.1.151:8080/webhooks';
const credentials = Buffer.from('QXKBXJ:dh1maerm0iriw4').toString('base64');
const payload = {
  id: 'opt-out-webhook',
  url: 'https://seventy1.net/api/sms-webhook',
  event: 'sms:received'
};

async function tryRegister(attempts = 12) {
  for (let i = 0; i < attempts; i++) {
    console.log(`[Attempt ${i + 1}/${attempts}] Connecting to ${url}...`);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Basic ' + credentials
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      
      const text = await res.text();
      console.log('SUCCESS! STATUS:', res.status, 'BODY:', text);
      return;
    } catch (err) {
      console.log(`Failed: ${err.message}. Retrying in 5 seconds...`);
      await new Promise(r => setTimeout(r, 5000));
    }
  }
  console.log("Gave up after 12 attempts. Please check that your phone is on the exact same WiFi network as your computer, and the SMSGate app is open on the screen.");
}

tryRegister();
