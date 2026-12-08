import { sendSmsMessage } from './utils/smsHelper.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { subject, message, phones } = req.body;

    if (!message || !phones || !Array.isArray(phones)) {
      return res.status(400).json({ error: 'Missing message or phones array' });
    }

    if (phones.length === 0) {
      return res.status(400).json({ error: 'No phone numbers provided' });
    }

    console.log(`[SMS Blast] Starting blast to ${phones.length} subscribers...`);
    let successCount = 0;
    let failCount = 0;

    for (const phone of phones) {
      try {
        const success = await sendSmsMessage(phone, message);
        if (success) {
          successCount++;
        } else {
          failCount++;
        }
      } catch (err) {
        console.error(`[SMS Blast] Failed for ${phone}:`, err);
        failCount++;
      }
    }

    console.log(`[SMS Blast] Complete. Success: ${successCount}, Fail: ${failCount}`);
    
    return res.status(200).json({ 
      success: true, 
      message: `Blast complete. Sent to ${successCount}, Failed: ${failCount}` 
    });

  } catch (err: any) {
    console.error("SMS Blast Error:", err);
    res.status(500).json({ error: err.message });
  }
}
