import nodemailer from "nodemailer";

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { session, adminEmail } = req.body;
    if (!session) {
      return res.status(400).json({ error: "Missing session data" });
    }

    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;

    if (!emailUser || !emailPass) {
      console.warn("Email configuration missing, cannot send inactivity email");
      return res.status(500).json({ error: "Email configuration missing" });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: emailUser, pass: emailPass },
    });

    if (session.contactMethod === 'phone') {
      // Send email to staff member reminding them to text/call
      if (!adminEmail) {
        return res.status(400).json({ error: "Missing adminEmail for phone follow-up" });
      }

      await transporter.sendMail({
        from: `"Chat System" <${emailUser}>`,
        to: adminEmail,
        subject: `ACTION REQUIRED: Inactive Chat with ${session.contactName}`,
        text: `The chat with ${session.contactName} was closed due to 15 minutes of inactivity.\n\nThey requested to be contacted by phone.\nPlease call or text them at: ${session.contactInfo}\n\nSession ID: ${session.sessionId}`,
        html: `<p>The chat with <strong>${session.contactName}</strong> was closed due to 15 minutes of inactivity.</p>
               <p>They requested to be contacted by phone.</p>
               <p><strong>Please call or text them at:</strong> ${session.contactInfo}</p>
               <br/>
               <p><small>Session ID: ${session.sessionId}</small></p>`
      });
    } else {
      // Send email to the customer
      await transporter.sendMail({
        from: `"Support Team" <${emailUser}>`,
        to: session.contactInfo,
        subject: `We'll be right with you!`,
        text: `Hi ${session.contactName},\n\nThank you for reaching out via live chat! We typically reply within 15 minutes, but since we missed you, our team will review your message and get back to you shortly via email.\n\nThank you!`,
        html: `<p>Hi ${session.contactName},</p>
               <p>Thank you for reaching out via live chat!</p>
               <p>We typically reply within 15 minutes, but since we missed you, our team will review your message and get back to you shortly via email.</p>
               <br/>
               <p>Thank you!</p>`
      });
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Failed to send inactivity email:", error);
    return res.status(500).json({ error: "Failed to send inactivity email" });
  }
}
