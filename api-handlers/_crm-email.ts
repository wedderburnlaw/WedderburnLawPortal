import nodemailer from 'nodemailer';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { clientEmail, subject, html } = req.body;
    
    if (!clientEmail || !subject || !html) {
      return res.status(400).json({ error: "Missing required email data" });
    }

    if ((process.env.SMTP_USER || process.env.EMAIL_USER) && (process.env.SMTP_PASS || process.env.EMAIL_PASS)) {
      const transporter = nodemailer.createTransport({
        service: 'gmail', // Requires App Password if using Gmail
        auth: {
          user: process.env.SMTP_USER || process.env.EMAIL_USER,
          pass: process.env.SMTP_PASS || process.env.EMAIL_PASS
        }
      });

      const mailOptions = {
        from: `"${process.env.VITE_COMPANY_NAME || process.env.SITE_NAME || 'Support'}" <${process.env.SMTP_USER || process.env.EMAIL_USER}>`,
        to: clientEmail,
        subject: subject,
        html: html
      };

      await transporter.sendMail(mailOptions);
    } else {
      console.log("Mocking CRM email send because SMTP credentials are not set.");
      console.log("To:", clientEmail);
      console.log("Subject:", subject);
      console.log("Body:", html);
    }

    return res.status(200).json({ success: true });
  } catch (err: any) {
    console.error("CRM Email Send Error:", err);
    return res.status(500).json({ error: "Internal Server Error", details: err.message });
  }
}
