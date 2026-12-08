import nodemailer from "nodemailer";
import { sendGoogleChatMessage, getNotificationSettings } from './utils/googleChat.js';
export default async function handler(req: any, res: any) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { name, email, phone, message, subject } = req.body;

    // Validate inputs
    if (!name || (!email && !phone) || !message) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Determine the email user/pass from env
    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;

    // Check if configured
    if (!emailUser || !emailPass) {
      console.error("Email configuration missing! Please configure EMAIL_USER and EMAIL_PASS in your environment.");
      return res.status(500).json({ 
        error: "Email server not configured. Please contact us directly."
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

    // Send the email
    const recipients = [emailUser];
    if (process.env.NOTIFICATION_EMAIL && !recipients.includes(process.env.NOTIFICATION_EMAIL)) {
      recipients.push(process.env.NOTIFICATION_EMAIL);
    }
    const targetEmail = recipients.join(", ");

    await transporter.sendMail({
      from: `"${name}" <${emailUser}>`,
      replyTo: email || emailUser,
      to: targetEmail,
      subject: `New Contact Form Message: ${subject || "General Inquiry"}`,
      text: `Name: ${name}\nEmail: ${email || 'N/A'}\nPhone: ${phone || 'N/A'}\n\nMessage:\n${message}`,
      html: `<p><strong>Name:</strong> ${name}</p>
             <p><strong>Email:</strong> ${email || 'N/A'}</p>
             <p><strong>Phone:</strong> ${phone || 'N/A'}</p>
             <p><strong>Subject:</strong> ${subject}</p>
             <br/>
             <p><strong>Message:</strong></p>
             <p>${message.replace(/\n/g, '<br/>')}</p>`,
    });

    // 2. Record Customer / Inquiry in pos_customers CRM
    try {
      const { getAdminDb } = await import('./utils/firebaseAdmin.js');
      const db = getAdminDb();
      if (db) {
        const cleanEmail = (email || '').toLowerCase().trim();
        const docKey = cleanEmail || (phone || '').replace(/[^0-9]/g, '') || `contact_${Date.now()}`;
        const nameParts = (name || '').trim().split(/\s+/);
        const firstName = nameParts[0] || 'Prospective';
        const lastName = nameParts.slice(1).join(' ') || 'Client';

        await db.collection('pos_customers').doc(docKey).set({
          firstName,
          lastName,
          name: name.trim(),
          email: cleanEmail,
          phone: phone ? phone.trim() : '',
          customRequest: message.trim(),
          inquiry: subject ? subject.trim() : 'Contact Form Inquiry',
          notes: `[Contact Form]: ${subject || 'Inquiry'}: "${message.trim()}"`,
          leadType: 'contact_form',
          source: 'contact_page',
          isLead: true,
          status: 'lead',
          tags: ['Contact Form', 'Inquiry Lead'],
          updatedAt: new Date(),
          createdAt: new Date()
        }, { merge: true });
      }
    } catch (crmErr) {
      console.warn('Failed to record contact lead in CRM:', crmErr);
    }

    // 3. Google Chat & SMS Notification
    try {
      const settings = await getNotificationSettings();
      if (settings) {
        if (settings.formsChat !== false) {
          await sendGoogleChatMessage(`*New Contact Form Submission!*\n*From:* ${name}\n*Email:* ${email || 'N/A'}\n*Phone:* ${phone || 'N/A'}\n*Subject:* ${subject || 'N/A'}\n*Message:* "${message}"`);
        }
        
        if (settings.formsSms === true && settings.adminPhone) {
          const { sendSmsMessage } = await import('./utils/smsHelper');
          await sendSmsMessage(settings.adminPhone, `New Contact Form from ${name}: "${message.substring(0, 100)}..."`);
        }
      }
    } catch (e) {
      console.error("Failed to send notifications for contact form:", e);
    }

    return res.status(200).json({ success: true, message: "Message sent successfully" });
  } catch (error) {
    console.error("Error in contact form handler:", error);
    return res.status(500).json({ error: "An unexpected error occurred" });
  }
}
