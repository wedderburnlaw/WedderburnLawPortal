import nodemailer from 'nodemailer';
import { sendSmsMessage } from './utils/smsHelper.js';
import { getAdminDb } from './utils/firebaseAdmin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const {
      contractId,
      clientName,
      clientEmail,
      clientPhone,
      contractTitle,
      signingUrl,
      customMessage
    } = req.body;

    if (!contractId || !signingUrl) {
      return res.status(400).json({ error: 'Missing required contract signing data' });
    }

    let emailSent = false;
    let smsSent = false;

    // Dynamic business configuration
    let businessName = process.env.BUSINESS_NAME || process.env.VITE_COMPANY_NAME || process.env.SITE_NAME || '71 - Seventy One Services LLC';
    let shortName = process.env.BUSINESS_SHORT_NAME || process.env.SITE_NAME || '71';
    let businessPhone = process.env.BUSINESS_PHONE || process.env.VITE_COMPANY_PHONE || '+1 (971) 771-1710';
    let businessEmail = process.env.BUSINESS_EMAIL || process.env.VITE_CONTACT_EMAIL || process.env.EMAIL_USER || process.env.SMTP_USER || 'admin@seventy1.net';
    let businessWebsite = process.env.BUSINESS_WEBSITE || process.env.SITE_URL || 'https://www.Seventy1.net';

    try {
      const db = getAdminDb();
      if (db) {
        const generalSnap = await db.collection('settings').doc('general').get();
        if (generalSnap.exists) {
          const g = generalSnap.data();
          if (g?.businessName) businessName = g.businessName;
          if (g?.shortName) shortName = g.shortName;
          if (g?.phone) businessPhone = g.phone;
          if (g?.email) businessEmail = g.email;
          if (g?.website) businessWebsite = g.website;
        }
      }
    } catch (e) {
      // Continue with defaults
    }

    const cleanFirstName = clientName ? clientName.trim().split(' ')[0] : 'there';
    const documentName = contractTitle || 'Agreement / Contract';

    // 1. Send Email if email is provided
    if (clientEmail) {
      const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
      const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

      if (smtpUser && smtpPass) {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: smtpUser,
            pass: smtpPass
          }
        });

        const mailOptions = {
          from: `"${businessName}" <${smtpUser}>`,
          to: clientEmail,
          subject: `Action Required: Signature Requested for ${documentName} - ${shortName || businessName}`,
          html: `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px 24px; background-color: #18181b; color: #f4f4f5; border-radius: 16px; border: 1px solid #27272a;">
              
              <!-- Header / Title -->
              <div style="margin-bottom: 24px;">
                <span style="display: inline-block; padding: 4px 10px; background-color: rgba(245, 158, 11, 0.15); color: #f59e0b; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; border: 1px solid rgba(245, 158, 11, 0.3);">
                  E-Signature Request
                </span>
                <h2 style="color: #f59e0b; margin: 12px 0 6px 0; font-size: 26px; font-weight: 800; letter-spacing: -0.5px;">
                  Hi ${cleanFirstName}!
                </h2>
                <p style="font-size: 15px; line-height: 1.6; color: #e4e4e7; margin: 0;">
                  ${businessName} has prepared a document that requires your review and legally binding electronic signature.
                </p>
              </div>

              <!-- Document Summary Box -->
              <div style="background-color: #27272a; border: 1px solid #3f3f46; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
                  <span style="color: #a1a1aa; font-size: 13px;">Document:</span>
                  <span style="color: #ffffff; font-weight: 700; font-size: 14px;">${documentName}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
                  <span style="color: #a1a1aa; font-size: 13px;">Recipient:</span>
                  <span style="color: #ffffff; font-weight: 600; font-size: 14px;">${clientName || clientEmail}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                  <span style="color: #a1a1aa; font-size: 13px;">Status:</span>
                  <span style="color: #fbbf24; font-weight: 700; font-size: 13px; text-transform: uppercase;">Awaiting Your Signature</span>
                </div>
                ${customMessage ? `
                <div style="margin-top: 14px; padding-top: 12px; border-top: 1px dashed #3f3f46; font-size: 13px; color: #d4d4d8; font-style: italic;">
                  "${customMessage}"
                </div>` : ''}
              </div>

              <!-- CTA Button -->
              <div style="text-align: center; margin: 32px 0;">
                <a href="${signingUrl}" style="display: inline-block; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #000000; font-size: 16px; font-weight: 700; padding: 14px 32px; border-radius: 10px; text-decoration: none; box-shadow: 0 4px 14px rgba(245, 158, 11, 0.4); text-transform: uppercase; letter-spacing: 0.5px;">
                  Review & Sign Document &rarr;
                </a>
              </div>

              <!-- ESIGN & Portal Info -->
              <div style="background-color: rgba(245, 158, 11, 0.05); border: 1px solid rgba(245, 158, 11, 0.2); border-radius: 8px; padding: 14px; margin-bottom: 24px;">
                <p style="font-size: 12px; color: #d4d4d8; margin: 0; line-height: 1.5;">
                  <strong>ESIGN Act Compliant:</strong> By completing electronic signature, you agree to conduct this transaction electronically with legally binding effect under the Federal ESIGN Act and UETA. A copy of the executed document and audit certificate will be stored in your Client Portal account.
                </p>
              </div>

              <!-- Direct Link Fallback -->
              <p style="font-size: 12px; color: #71717a; word-break: break-all; margin-bottom: 28px; line-height: 1.5;">
                Button not working? Copy and paste this URL into your browser:<br/>
                <a href="${signingUrl}" style="color: #fbbf24; text-decoration: underline;">${signingUrl}</a>
              </p>

              <!-- Footer -->
              <div style="border-top: 1px solid #27272a; padding-top: 20px; text-align: center; color: #71717a; font-size: 12px; line-height: 1.6;">
                <p style="margin: 0 0 4px 0; font-weight: 600; color: #a1a1aa;">${businessName}</p>
                <p style="margin: 0 0 4px 0;">Phone: ${businessPhone} | Email: ${businessEmail}</p>
                <p style="margin: 0;"><a href="${businessWebsite}" style="color: #71717a; text-decoration: none;">${businessWebsite}</a></p>
              </div>

            </div>
          `
        };

        await transporter.sendMail(mailOptions);
        emailSent = true;
      }
    }

    // 2. Send SMS if phone is provided
    if (clientPhone) {
      try {
        const smsText = `Hi ${cleanFirstName}, ${shortName || businessName} has prepared "${documentName}" for your electronic signature: ${signingUrl}`;
        const smsResult = await sendSmsMessage(clientPhone, smsText);
        if (smsResult && !(smsResult as any)?.error) {
          smsSent = true;
        }
      } catch (smsErr) {
        console.error('SMS notification error:', smsErr);
      }
    }

    // 3. Log History Entry in Firestore
    try {
      const db = getAdminDb();
      if (db) {
        const now = new Date().toISOString();
        const contractRef = db.collection('contracts').doc(contractId);
        const contractDoc = await contractRef.get();
        if (contractDoc.exists) {
          const currentHistory = contractDoc.data()?.history || [];
          currentHistory.push({
            action: 'sent',
            timestamp: now,
            recipient: clientEmail || clientPhone,
            channel: emailSent && smsSent ? 'email_and_sms' : emailSent ? 'email' : 'sms',
            notes: `Signing invitation dispatched to ${[clientEmail, clientPhone].filter(Boolean).join(' / ')}`
          });
          await contractRef.update({
            history: currentHistory,
            lastSentAt: now,
            status: contractDoc.data()?.status === 'draft' ? 'pending_signature' : (contractDoc.data()?.status || 'pending_signature')
          });
        }
      }
    } catch (dbErr) {
      console.warn('Could not update contract history in firestore:', dbErr);
    }

    return res.status(200).json({
      success: true,
      emailSent,
      smsSent,
      signingUrl
    });

  } catch (error: any) {
    console.error('Error dispatching contract signing invitation:', error);
    return res.status(500).json({ error: error.message || 'Failed to dispatch contract' });
  }
}
