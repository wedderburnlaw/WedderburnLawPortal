import { getAdminDb } from './utils/firebaseAdmin.js';
import { sendSmsWithDetails } from './utils/smsHelper.js';
import { getBackendBranding } from './utils/brandingHelper.js';
import nodemailer from 'nodemailer';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { firstName, lastName, phone, email, notes, interestedServices, company, address, city, state, zip } = req.body || {};

    const cleanFirstName = (firstName || '').trim();
    const cleanLastName = (lastName || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPhone = (phone || '').trim();
    const cleanNotes = (notes || '').trim();
    const cleanCompany = (company || '').trim();
    const cleanAddress = (address || '').trim();
    const cleanCity = (city || '').trim();
    const cleanState = (state || '').trim();
    const cleanZip = (zip || '').trim();
    const servicesList = Array.isArray(interestedServices) ? interestedServices : [];

    if (!cleanFirstName) {
      return res.status(400).json({ error: 'First name is required.' });
    }

    if (!cleanEmail && !cleanPhone) {
      return res.status(400).json({ error: 'Please provide either a phone number or an email address.' });
    }

    const db = getAdminDb();
    if (!db) {
      return res.status(500).json({ error: 'Database not initialized' });
    }

    // Determine document ID for customer
    let customerId = '';
    if (cleanEmail) {
      customerId = cleanEmail;
    } else if (cleanPhone) {
      customerId = `phone_${cleanPhone.replace(/[^0-9]/g, '')}`;
    } else {
      customerId = `lead_${Date.now()}`;
    }

    const customerRef = db.collection('pos_customers').doc(customerId);
    const existingSnap = await customerRef.get();
    const existingData = existingSnap.exists ? existingSnap.data() : {};

    const fullName = `${cleanFirstName} ${cleanLastName}`.trim();

    const customerData: any = {
      firstName: cleanFirstName,
      lastName: cleanLastName,
      updatedAt: new Date(),
      leadType: 'card_exchange',
      source: 'digital_business_card',
      isLead: true,
      interestedServices: servicesList,
      tags: Array.from(new Set([...(existingData?.tags || []), 'Card Exchange', 'Lead', ...servicesList]))
    };

    if (cleanCompany) customerData.company = cleanCompany;
    if (cleanAddress) customerData.address = cleanAddress;
    if (cleanCity) customerData.city = cleanCity;
    if (cleanState) customerData.state = cleanState;
    if (cleanZip) customerData.zip = cleanZip;

    if (cleanEmail) {
      customerData.email = cleanEmail;
      customerData.emailOptIn = true;
    }

    if (cleanPhone) {
      customerData.phone = cleanPhone;
      customerData.smsOptIn = true;
    }

    if (cleanNotes) {
      customerData.notes = existingData?.notes 
        ? `${existingData.notes}\n[${new Date().toLocaleDateString()} Card Exchange]: ${cleanNotes}`
        : `[${new Date().toLocaleDateString()} Card Exchange]: ${cleanNotes}`;
    }

    if (!existingSnap.exists) {
      customerData.createdAt = new Date();
      customerData.connectedAt = new Date();
      customerData.totalSpent = 0;
      customerData.loyaltyPoints = 0;
    } else if (!existingData?.connectedAt) {
      customerData.connectedAt = existingData?.createdAt || new Date();
    }

    await customerRef.set(customerData, { merge: true });

    let smsSent = false;
    let emailSent = false;

    let smsResult: any = null;

    const branding = await getBackendBranding(db);
    let businessName = branding.businessName;
    let shortName = branding.shortName;
    let legalName = branding.legalName;
    let businessTitle = process.env.BUSINESS_TITLE || branding.tagline || 'Digital Solutions & Services';
    let businessRole = process.env.BUSINESS_ROLE || 'Solutions & Services';
    let businessPhone = branding.phoneFormatted || branding.phone;
    let businessEmail = branding.email;
    let businessWebsite = branding.originUrl;
    let businessAddress = branding.address.full;

    const businessPhoneClean = businessPhone.replace(/[^0-9+]/g, '');

    // 1. Send SMS if phone is provided
    if (cleanPhone) {
      const senderSignoff = shortName || businessName || 'Our Team';
      const smsTemplates = [
        `Hey ${cleanFirstName}, really awesome meeting you! Hope your day brings you non-stop positive energy and great momentum. Feel free to save this line! - ${senderSignoff}`,
        `Hi ${cleanFirstName}! It was such a pleasure connecting with you today. Wishing you incredible success and inspiration in everything you're working on! - ${senderSignoff}`,
        `Hey ${cleanFirstName}, super glad our paths crossed today! Sending positive vibes your way for an amazing week ahead. Reach out to me here anytime. - ${senderSignoff}`,
        `Hi ${cleanFirstName}! Really great meeting you today. Hope your day is filled with good energy, great people, and big wins. Speak soon! - ${senderSignoff}`,
        `Hey ${cleanFirstName}, absolute pleasure meeting you! Wishing you all the best with all your goals and creative projects. Keep this number handy! - ${senderSignoff}`,
        `Hi ${cleanFirstName}! Truly awesome connecting with you today. May your week be full of exciting opportunities and positive results! - ${senderSignoff}`
      ];
      const selectedSms = smsTemplates[Math.floor(Math.random() * smsTemplates.length)];
      smsResult = await sendSmsWithDetails(cleanPhone, selectedSms);
      smsSent = smsResult.success;

      if (smsSent) {
        const rawDigits = cleanPhone.replace(/[^0-9]/g, '');
        await db.collection('sms_subscribers').doc(rawDigits).set({
          phone: cleanPhone,
          firstName: cleanFirstName,
          lastName: cleanLastName,
          smsOptIn: true,
          optInDate: new Date(),
          source: 'digital_business_card'
        }, { merge: true });
      }
    }

    // Nodemailer Transporter Setup
    const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
    const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
    const ownerEmail = process.env.NOTIFICATION_EMAIL || process.env.SMTP_USER || process.env.EMAIL_USER || businessEmail;

    let transporter: any = null;
    if (smtpUser && smtpPass) {
      transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: smtpUser,
          pass: smtpPass
        }
      });
    }

    const noteLines = [
      `${shortName} - ${legalName}`,
      businessTitle,
      "",
      "Direct Contact:",
      businessPhone ? `Phone: ${businessPhone}` : '',
      businessEmail ? `Email: ${businessEmail}` : '',
      businessWebsite ? `Website: ${businessWebsite}` : '',
      "",
      businessAddress ? `Location: ${businessAddress}` : ''
    ].filter(Boolean);
    const noteEscaped = noteLines.join('\\n');

    // Dynamic vCard string
    const myVCard = `BEGIN:VCARD
VERSION:3.0
N:;${shortName};;;
FN:${businessName}
ORG:${legalName}
TITLE:${businessTitle}
ROLE:${businessRole}
${businessPhoneClean ? `TEL;TYPE=CELL:${businessPhoneClean}` : ''}
${businessPhoneClean ? `TEL;TYPE=WORK:${businessPhoneClean}` : ''}
${businessEmail ? `EMAIL;TYPE=INTERNET;TYPE=WORK:${businessEmail}` : ''}
${businessWebsite ? `URL;TYPE=WORK:${businessWebsite}` : ''}
${businessAddress ? `ADR;TYPE=WORK:;;${businessAddress.replace(/,/g, ';')};United States` : ''}
NOTE:${noteEscaped}
END:VCARD`;

    // 2. Send Welcome Email to Visitor if email is provided
    if (cleanEmail && transporter) {
      try {
        const visitorMailOptions = {
          from: `"${businessName}" <${smtpUser}>`,
          to: cleanEmail,
          subject: `Hi ${cleanFirstName} - Great Connecting With You!`,
          html: `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background-color: #18181b; color: #f4f4f5; border-radius: 16px;">
              <h2 style="color: #f59e0b; margin-top: 0;">Hi ${cleanFirstName}!</h2>
              <p style="font-size: 15px; line-height: 1.6; color: #e4e4e7;">
                Thank you for exchanging contact information with <strong>${businessName}</strong>. It was a pleasure connecting with you!
              </p>
              <div style="background-color: #27272a; border-left: 4px solid #f59e0b; padding: 16px; margin: 20px 0; border-radius: 8px;">
                <p style="margin: 0 0 8px 0; font-weight: bold; color: #ffffff;">${businessName}</p>
                ${businessPhone ? `<p style="margin: 0 0 4px 0; color: #d4d4d8;">📱 Mobile: ${businessPhone}</p>` : ''}
                ${businessEmail ? `<p style="margin: 0 0 4px 0; color: #d4d4d8;">✉️ Email: ${businessEmail}</p>` : ''}
                ${businessWebsite ? `<p style="margin: 0 0 4px 0; color: #d4d4d8;">🌐 Website: <a href="${businessWebsite}" style="color: #f59e0b;">${businessWebsite.replace(/^https?:\/\//, '')}</a></p>` : ''}
                ${businessAddress ? `<p style="margin: 0; color: #d4d4d8;">📍 Location: ${businessAddress}</p>` : ''}
              </div>
              <p style="font-size: 14px; color: #a1a1aa;">
                I've attached my digital vCard (.vcf) file to this email so you can add me directly to your phone contacts.
              </p>
              <div style="margin-top: 24px; pt: 16px; border-top: 1px solid #3f3f46; font-size: 12px; color: #71717a; text-align: center;">
                ${legalName}
              </div>
            </div>
          `,
          attachments: [
            {
              filename: `${shortName.replace(/[^a-zA-Z0-9]/g, '_')}_Contact.vcf`,
              content: myVCard,
              contentType: 'text/vcard'
            }
          ]
        };
        await transporter.sendMail(visitorMailOptions);
        emailSent = true;
      } catch (visitorEmailErr) {
        console.error("Failed to send welcome email to lead:", visitorEmailErr);
      }
    }

    // 3. Send Notification Email with Lead's vCard to Owner
    if (transporter && ownerEmail) {
      try {
        const leadVcard = `BEGIN:VCARD
VERSION:3.0
N:${cleanLastName};${cleanFirstName};;;
FN:${fullName}
${cleanPhone ? `TEL;type=CELL:${cleanPhone}` : ''}
${cleanEmail ? `EMAIL:${cleanEmail}` : ''}
${cleanNotes ? `NOTE:${cleanNotes.replace(/\n/g, ' ')}` : ''}
END:VCARD`;

        const ownerMailOptions = {
          from: `"${businessName} Digital Card" <${smtpUser}>`,
          to: [ownerEmail],
          subject: `📇 New Card Contact Exchange: ${fullName}`,
          html: `
            <h3>📇 New Contact Connection Exchanged!</h3>
            <p><strong>Name:</strong> ${fullName}</p>
            <p><strong>Phone:</strong> ${cleanPhone || 'N/A'}</p>
            <p><strong>Email:</strong> ${cleanEmail || 'N/A'}</p>
            ${servicesList.length > 0 ? `<p><strong>Interested In:</strong> ${servicesList.join(', ')}</p>` : ''}
            ${cleanNotes ? `<p><strong>Note/Inquiry:</strong> ${cleanNotes}</p>` : ''}
            <p><strong>Automated Status:</strong> SMS Sent: ${smsSent ? '✅ Yes' : '❌ No'} | Email Sent: ${emailSent ? '✅ Yes' : '❌ No'}</p>
            <br/>
            <p>The visitor's contact card (.vcf) is attached below. Open it to add them to your phone contacts in 1 click.</p>
          `,
          attachments: [
            {
              filename: `${cleanFirstName}_${cleanLastName}_Contact.vcf`,
              content: leadVcard,
              contentType: 'text/vcard'
            }
          ]
        };
        await transporter.sendMail(ownerMailOptions);
      } catch (ownerEmailErr) {
        console.error("Failed to send lead alert email to owner:", ownerEmailErr);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Contact exchange completed successfully',
      smsSent,
      smsError: smsResult?.error,
      emailSent,
      customer: {
        id: customerId,
        firstName: cleanFirstName,
        lastName: cleanLastName,
        email: cleanEmail,
        phone: cleanPhone
      }
    });

  } catch (err: any) {
    console.error("Exchange Contact API Error:", err);
    res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
}
