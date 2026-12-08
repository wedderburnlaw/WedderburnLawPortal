import nodemailer from 'nodemailer';
import { sendSmsMessage } from './utils/smsHelper.js';
import { getAdminDb } from './utils/firebaseAdmin.js';
import { getBackendBranding } from './utils/brandingHelper.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const {
      invoiceId,
      clientName,
      clientEmail,
      clientPhone,
      amount,
      dueDate,
      notes,
      type = 'invoice',
      items = [],
      checkoutUrl,
      paymentPlan
    } = req.body;
    
    if (!invoiceId || !checkoutUrl) {
      return res.status(400).json({ error: "Missing required invoice data" });
    }

    let emailSent = false;
    let smsSent = false;

    const db = getAdminDb();
    const branding = await getBackendBranding(db);
    let businessName = branding.businessName;
    let shortName = branding.shortName;
    let legalName = branding.legalName;
    let businessPhone = branding.phoneFormatted || branding.phone;
    let businessEmail = branding.email;
    let businessWebsite = branding.originUrl;
    let businessAddress = branding.address.full;

    const isEstimate = type === 'estimate';
    const cleanFirstName = clientName ? clientName.trim().split(' ')[0] : 'there';
    const docLabel = isEstimate ? 'Estimate / Quote' : 'Invoice';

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

        const itemsRows = Array.isArray(items) && items.length > 0 ? items.map((it: any) => `
          <tr style="border-bottom: 1px solid #27272a;">
            <td style="padding: 10px 0; color: #f4f4f5; font-size: 14px;">${it.description || it.name || 'Line Item'}</td>
            <td style="padding: 10px 8px; text-align: center; color: #a1a1aa; font-size: 14px;">${it.quantity || 1}</td>
            <td style="padding: 10px 0; text-align: right; color: #f4f4f5; font-weight: 600; font-size: 14px;">$${Number((it.total ?? ((it.unitPrice || it.price || 0) * (it.quantity || 1))) || 0).toFixed(2)}</td>
          </tr>
        `).join('') : '';

        const mailOptions = {
          from: `"${businessName}" <${smtpUser}>`,
          to: clientEmail,
          subject: `${docLabel} #${invoiceId} from ${shortName || businessName}`,
          html: `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px 24px; background-color: #18181b; color: #f4f4f5; border-radius: 16px; border: 1px solid #27272a;">
              
              <!-- Header / Title -->
              <div style="margin-bottom: 24px;">
                <span style="display: inline-block; padding: 4px 10px; background-color: rgba(245, 158, 11, 0.15); color: #f59e0b; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; border: 1px solid rgba(245, 158, 11, 0.3);">
                  ${docLabel}
                </span>
                <h2 style="color: #f59e0b; margin: 12px 0 6px 0; font-size: 26px; font-weight: 800; letter-spacing: -0.5px;">
                  Hi ${cleanFirstName}!
                </h2>
                <p style="font-size: 15px; line-height: 1.6; color: #e4e4e7; margin: 0;">
                  Here is your official ${docLabel.toLowerCase()} from <strong>${businessName}</strong>.
                </p>
              </div>

              <!-- Main Highlight Card Block (Styled like Connect Email) -->
              <div style="background-color: #27272a; border-left: 4px solid #f59e0b; padding: 20px; margin: 24px 0; border-radius: 8px;">
                <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 12px;">
                  <div>
                    <p style="margin: 0; font-size: 12px; text-transform: uppercase; color: #a1a1aa; letter-spacing: 0.5px;">Document Number</p>
                    <p style="margin: 2px 0 0 0; font-size: 16px; font-weight: bold; color: #ffffff; font-family: monospace;">${invoiceId}</p>
                  </div>
                  <div style="text-align: right;">
                    <p style="margin: 0; font-size: 12px; text-transform: uppercase; color: #a1a1aa; letter-spacing: 0.5px;">Amount Due</p>
                    <p style="margin: 2px 0 0 0; font-size: 26px; font-weight: 800; color: #10b981; font-family: monospace;">$${Number(amount || 0).toFixed(2)}</p>
                  </div>
                </div>

                ${dueDate ? `
                  <div style="border-top: 1px solid #3f3f46; padding-top: 10px; margin-top: 10px;">
                    <p style="margin: 0; font-size: 13px; color: #d4d4d8;">
                      📅 <strong>Due Date:</strong> ${dueDate}
                    </p>
                  </div>
                ` : ''}

                ${notes ? `
                  <div style="border-top: 1px solid #3f3f46; padding-top: 10px; margin-top: 10px;">
                    <p style="margin: 0; font-size: 13px; color: #d4d4d8; font-style: italic;">
                      💬 "${notes}"
                    </p>
                  </div>
                ` : ''}

                ${paymentPlan?.enabled ? `
                  <div style="border-top: 1px solid #3f3f46; padding-top: 10px; margin-top: 10px;">
                    <p style="margin: 0; font-size: 13px; color: #10b981;">
                      💳 <strong>Payment Plan:</strong> ${Number(paymentPlan.depositAmount || 0) > 0 ? `$${Number(paymentPlan.depositAmount).toFixed(2)} deposit, followed by ` : ''}${paymentPlan.numberOfInstallments} payments of $${Number(paymentPlan.installmentAmount || 0).toFixed(2)} (${paymentPlan.frequency})
                    </p>
                  </div>
                ` : ''}
              </div>

              <!-- Line Items Breakdown Table -->
              ${itemsRows ? `
                <div style="margin: 24px 0; background-color: #202023; border: 1px solid #2e2e32; border-radius: 8px; padding: 16px;">
                  <p style="margin: 0 0 12px 0; font-size: 12px; font-weight: bold; text-transform: uppercase; color: #a1a1aa; letter-spacing: 0.5px;">
                    Summary of Items & Services
                  </p>
                  <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                      <tr style="border-bottom: 1px solid #3f3f46; text-align: left; font-size: 11px; text-transform: uppercase; color: #71717a;">
                        <th style="padding: 6px 0;">Item</th>
                        <th style="padding: 6px 8px; text-align: center;">Qty</th>
                        <th style="padding: 6px 0; text-align: right;">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${itemsRows}
                    </tbody>
                  </table>
                </div>
              ` : ''}

              <!-- Direct Payment / Review Button -->
              <div style="text-align: center; margin: 32px 0 28px 0;">
                <a href="${checkoutUrl}" style="background: linear-gradient(135deg, #f59e0b, #d97706); color: #18181b; padding: 14px 36px; text-decoration: none; border-radius: 12px; font-weight: 800; font-size: 16px; display: inline-block; letter-spacing: 0.5px; box-shadow: 0 10px 20px -5px rgba(245, 158, 11, 0.4);">
                  ${isEstimate ? 'Review & Approve Quote →' : paymentPlan?.enabled ? `Review & Start Payment Plan ($${Number(paymentPlan.depositAmount > 0 ? paymentPlan.depositAmount : (paymentPlan.installmentAmount || amount || 0)).toFixed(2)}) →` : `Pay Securely Online ($${Number(amount || 0).toFixed(2)}) →`}
                </a>
                <p style="margin: 10px 0 0 0; font-size: 12px; color: #71717a;">
                  Fast, secure 1-click checkout powered by Stripe
                </p>
              </div>
              <!-- Direct Contact Information (Same as Connect Email) -->
              <div style="background-color: #27272a; border-left: 4px solid #f59e0b; padding: 16px; margin: 24px 0; border-radius: 8px;">
                <p style="margin: 0 0 8px 0; font-weight: bold; color: #ffffff;">${businessName}</p>
                ${businessPhone ? `<p style="margin: 0 0 4px 0; color: #d4d4d8; font-size: 14px;">📱 Mobile: ${businessPhone}</p>` : ''}
                ${businessEmail ? `<p style="margin: 0 0 4px 0; color: #d4d4d8; font-size: 14px;">✉️ Email: ${businessEmail}</p>` : ''}
                ${businessWebsite ? `<p style="margin: 0 0 4px 0; color: #d4d4d8; font-size: 14px;">🌐 Website: <a href="${businessWebsite}" style="color: #f59e0b; text-decoration: none;">${businessWebsite.replace(/^https?:\/\//, '')}</a></p>` : ''}
                ${businessAddress ? `<p style="margin: 0; color: #d4d4d8; font-size: 14px;">📍 Location: ${businessAddress}</p>` : ''}
              </div>

              <!-- Footer with Legal Name -->
              <div style="margin-top: 28px; padding-top: 16px; border-top: 1px solid #3f3f46; font-size: 12px; color: #71717a; text-align: center;">
                <p style="margin: 0;">${legalName}</p>
                <p style="margin: 4px 0 0 0; color: #52525b;">Thank you for your business!</p>
              </div>

            </div>
          `
        };

        await transporter.sendMail(mailOptions);
        emailSent = true;
      } else {
        console.log("Mocking invoice email send because SMTP credentials are not set. Invoice URL:", checkoutUrl);
        emailSent = true;
      }
    }

    // 2. Send SMS if phone is provided
    if (clientPhone) {
      const planSuffix = paymentPlan?.enabled ? ` (${paymentPlan.numberOfInstallments}x payment plan)` : '';
      const smsText = `Hi ${cleanFirstName}! Here is your ${isEstimate ? 'estimate' : 'invoice'} (${invoiceId}) for $${Number(amount || 0).toFixed(2)}${planSuffix} from ${shortName || businessName}. Pay securely online here: ${checkoutUrl}`;
      try {
        await sendSmsMessage(clientPhone, smsText);
        smsSent = true;
      } catch (smsError) {
        console.error("Failed to send invoice SMS:", smsError);
      }
    }

    if (!emailSent && !smsSent) {
      return res.status(400).json({ error: "No email or phone provided to send the invoice to." });
    }

    // 3. Automatically record sent status & audit log on the Firestore invoice record
    try {
      const cleanInvNum = String(invoiceId || '').trim();
      if (cleanInvNum) {
        let targetDocRef = db.collection('invoices').doc(cleanInvNum);
        let targetSnap = await targetDocRef.get();
        if (!targetSnap.exists) {
          const qSnap = await db.collection('invoices').where('invoiceNumber', '==', cleanInvNum).limit(1).get();
          if (!qSnap.empty) {
            targetDocRef = qSnap.docs[0].ref;
            targetSnap = qSnap.docs[0];
          } else {
            const qOrder = await db.collection('invoices').where('orderId', '==', cleanInvNum).limit(1).get();
            if (!qOrder.empty) {
              targetDocRef = qOrder.docs[0].ref;
              targetSnap = qOrder.docs[0];
            }
          }
        }

        if (targetSnap.exists) {
          const invData = targetSnap.data() || {};
          const nextStatus = invData.status === 'paid' ? 'paid' : 'sent';
          await targetDocRef.set({
            status: nextStatus,
            sentAt: invData.sentAt || new Date(),
            lastSentAt: new Date(),
            history: (invData.history || []).concat({
              action: 'sent',
              channel: emailSent && smsSent ? 'email_and_sms' : emailSent ? 'email' : 'sms',
              recipient: clientEmail || clientPhone,
              timestamp: new Date().toISOString()
            })
          }, { merge: true });
        }
      }
    } catch (dbErr) {
      console.warn("[_invoice-send] Notice updating Firestore invoice record:", dbErr);
    }

    return res.status(200).json({ success: true, emailSent, smsSent });
  } catch (err: any) {
    console.error("Invoice Send Error:", err);
    return res.status(500).json({ error: "Internal Server Error", details: err.message });
  }
}

