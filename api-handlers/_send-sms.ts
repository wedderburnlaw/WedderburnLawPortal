import { sendSmsWithDetails } from './utils/smsHelper.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { phone, message } = req.body;

    if (!phone || !message) {
      return res.status(400).json({ error: 'Missing phone or message parameter' });
    }

    const result = await sendSmsWithDetails(phone, message);

    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: result.error || 'Failed to send SMS via SMS Gateway.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'SMS sent successfully to gateway',
      formattedPhone: result.formattedPhone
    });
  } catch (error: any) {
    console.error('Send SMS Error:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}
