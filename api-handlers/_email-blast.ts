import nodemailer from "nodemailer";

export default async function handler(req: any, res: any) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { subject, message, emails } = req.body;

    // Validate inputs
    if (!subject || !message || !emails || !Array.isArray(emails) || emails.length === 0) {
      return res.status(400).json({ error: "Missing required fields or no subscribers" });
    }

    // Determine the email user/pass from env
    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;

    // Check if configured
    if (!emailUser || !emailPass) {
      console.error("Email configuration missing!");
      return res.status(500).json({ 
        error: "Email server not configured. Cannot send blast."
      });
    }

    // Setup nodemailer transport
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: emailUser,
        pass: emailPass,
      },
    });

    // Send the email using BCC to protect subscriber privacy and send to everyone efficiently
    await transporter.sendMail({
      from: `"Seventy One Services" <${emailUser}>`,
      to: emailUser, // Send to self
      bcc: emails,   // BCC all subscribers
      subject: subject,
      text: message,
      html: `<div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
               ${message.replace(/\n/g, '<br/>')}
               <hr style="margin-top: 30px; border: none; border-top: 1px solid #eaeaea;" />
               <p style="color: #888; font-size: 12px; text-align: center;">
                 You are receiving this email because you subscribed to our newsletter.<br/>
                 To unsubscribe, log into your client portal and update your preferences.
               </p>
             </div>`,
    });

    return res.status(200).json({ success: true, count: emails.length });
  } catch (error) {
    console.error("Failed to send email blast:", error);
    return res.status(500).json({ error: "Failed to send email blast" });
  }
}
