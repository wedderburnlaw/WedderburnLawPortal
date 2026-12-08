import nodemailer from 'nodemailer';

/**
 * Sends a lockout notification email to the client when payment is past due.
 * Uses environment variables for SMTP configuration.
 */
export async function sendLockoutEmail(to: string, subject: string = 'Site Locked Due to Payment Issue') {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.example.com',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || ''
    }
  });

  const mailOptions = {
    from: `"Seventy One Services" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
    to,
    subject,
    text: 'Your site has been temporarily disabled due to a missed payment. Please contact your provider to resolve the issue.',
    html: `<p>Your site has been temporarily disabled due to a missed payment.</p><p>Please contact your provider to resolve the issue.</p>`
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Lockout email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.error('Error sending lockout email:', err);
    return { success: false, error: err };
  }
}
