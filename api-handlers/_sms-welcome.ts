import { getAdminDb } from './utils/firebaseAdmin.js';
import { sendSmsMessage } from './utils/smsHelper.js';
import nodemailer from 'nodemailer';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { customerId } = req.body;
    
    if (!customerId) {
      return res.status(400).json({ error: 'Missing customerId' });
    }

    const db = getAdminDb();
    if (!db) {
      return res.status(500).json({ error: 'Database not initialized' });
    }

    const customerRef = db.collection('pos_customers').doc(customerId.toLowerCase());
    const customerDoc = await customerRef.get();

    if (!customerDoc.exists) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const data = customerDoc.data();
    
    if (!data?.smsOptIn || !data?.phone) {
      return res.status(400).json({ error: 'Customer is not opted in or missing phone number' });
    }

    // Fetch welcome template from settings or use a friendly default
    const settingsDoc = await db.collection('business_settings').doc('general').get();
    const settings = settingsDoc.data() || {};
    let welcomeTemplate = settings.smsWelcomeTemplate || '{timeGreeting}{firstName}! Nice meeting you today. I\'m excited to connect with you! Have an amazing day! ✨';

    // Build dynamic greeting based on time of day (local time)
    const hour = new Date().getHours();
    let timeGreeting = 'Good morning';
    if (hour >= 18) {
      timeGreeting = 'Good evening';
    } else if (hour >= 12) {
      timeGreeting = 'Good afternoon';
    }

    const firstNameVal = data?.firstName ? `, ${data.firstName}` : '';
    welcomeTemplate = welcomeTemplate
      .replace('{timeGreeting}', timeGreeting)
      .replace('{firstName}', firstNameVal);

    // Send the welcome message
    const success = await sendSmsMessage(data.phone, welcomeTemplate);

    if (success) {
      // Add to sms_subscribers collection if not already there
      const cleanPhone = data.phone.replace(/[^0-9]/g, '');
      await db.collection('sms_subscribers').doc(cleanPhone).set({
        phone: data.phone,
        smsOptIn: true,
        optInDate: new Date(),
        email: customerId
      }, { merge: true });

      // Send notification email to the owner with the visitor's contact card (.vcf)
      const emailUser = process.env.SMTP_USER || process.env.EMAIL_USER;
      const emailPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
      const ownerNotificationEmail = process.env.NOTIFICATION_EMAIL || process.env.SMTP_USER || process.env.EMAIL_USER;
      const businessName = process.env.BUSINESS_NAME || process.env.SITE_NAME || 'Portal';

      if (emailUser && emailPass && ownerNotificationEmail) {
        try {
          const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
              user: emailUser,
              pass: emailPass
            }
          });

          const visitorFirstName = data?.firstName || 'New';
          const visitorLastName = data?.lastName || 'Connection';
          const visitorFullName = `${visitorFirstName} ${visitorLastName}`.trim();
          const visitorPhone = data?.phone || 'N/A';
          const visitorEmail = customerId.includes('@') ? customerId : (data?.email || 'N/A');

          const leadVcard = `BEGIN:VCARD
VERSION:3.0
N:${visitorLastName};${visitorFirstName};;;
FN:${visitorFullName}
TEL;type=CELL:${visitorPhone}
EMAIL:${visitorEmail}
END:VCARD`;

          const mailOptions = {
            from: `"${businessName}" <${emailUser}>`,
            to: [ownerNotificationEmail],
            subject: `New Contact Saved: ${visitorFullName}`,
            html: `<p>You have a new contact connection from your digital business card!</p>
                   <p><strong>Name:</strong> ${visitorFullName}</p>
                   <p><strong>Phone:</strong> ${visitorPhone}</p>
                   <p><strong>Email:</strong> ${visitorEmail}</p>
                   <br/>
                   <p>The contact card (VCF file) is attached to this email. Open the attachment on your phone or computer to instantly save them to your contacts.</p>`,
            attachments: [
              {
                filename: `${visitorFirstName}_${visitorLastName}_Contact.vcf`,
                content: leadVcard,
                contentType: 'text/vcard'
              }
            ]
          };

          await transporter.sendMail(mailOptions);
        } catch (emailErr) {
          console.error("Failed to send lead vCard email notification to owner:", emailErr);
        }
      }

      return res.status(200).json({ success: true, message: 'Welcome SMS sent and lead vCard emailed to owner' });
    } else {
      return res.status(500).json({ error: 'Failed to send SMS via gateway' });
    }

  } catch (err: any) {
    console.error("SMS Welcome Error:", err);
    res.status(500).json({ error: err.message });
  }
}
