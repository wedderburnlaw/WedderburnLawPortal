import nodemailer from 'nodemailer';
import { getAdminDb } from './utils/firebaseAdmin.js';
import { sendGoogleChatMessage } from './utils/googleChat.js';
import { sendSmsWithDetails } from './utils/smsHelper.js';
import { getBackendBranding } from './utils/brandingHelper.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  try {
    const {
      booking,
      proposer = 'customer',
      message = '',
      meetingType,
      meetingLocation,
      phone,
      date,
      time,
      terms,
    } = req.body || {};

    if (!booking || !booking.email) {
      return res.status(400).json({ error: "Missing booking data" });
    }

    const branding = await getBackendBranding();
    const rawClientName = (booking.name || booking.clientName || booking.customerName || [booking.firstName, booking.lastName].filter(Boolean).join(' ') || '').toString().replace(/undefined/gi, '').trim();
    const clientName = rawClientName || 'Valued Client';
    const clientEmail = (booking.email || '').toString().replace(/undefined/gi, '').trim().toLowerCase();
    const clientPhone = (phone || booking.phone || '').toString().replace(/undefined/gi, '').trim();
    const rawServiceName = (booking.service || (Array.isArray(booking.services) ? booking.services.filter(Boolean).join(', ') : '') || (typeof booking.services === 'string' ? booking.services : '') || booking.serviceName || booking.title || '').toString().replace(/undefined/gi, '').trim();
    const serviceName = rawServiceName || 'Consultation Session';
    const targetDate = (date || booking.date || '').toString().replace(/undefined/gi, '').trim() || new Date().toISOString().split('T')[0];
    const targetTime = (time || booking.time || '').toString().replace(/undefined/gi, '').trim() || '10:00 AM';
    const targetMeetingType: 'in_person' | 'phone' | 'video' = meetingType || booking.meetingType || 'in_person';
    const defaultAddress = (branding.address?.full || 'Company Headquarters').trim();
    let targetMeetingLocation = (meetingLocation || booking.meetingLocation || '').toString().replace(/undefined/gi, '').trim();
    if (!targetMeetingLocation || targetMeetingLocation === 'Main Location' || targetMeetingLocation === 'Business Location' || targetMeetingLocation === 'Business Headquarters') {
      if (targetMeetingType === 'in_person') targetMeetingLocation = defaultAddress;
      else if (targetMeetingType === 'phone') targetMeetingLocation = clientPhone ? `Direct Phone Call (${clientPhone})` : 'Phone Consultation';
      else targetMeetingLocation = 'Live Video Room';
    }
    const updateNote = (message || terms || booking.rescheduleNote || '').toString().replace(/undefined/gi, '').trim();

    const businessName = branding.businessName || 'Bookings';
    const ownerEmail = process.env.NOTIFICATION_EMAIL || branding.email || process.env.SMTP_USER || process.env.EMAIL_USER || 'admin@domain.com';
    const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
    const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
    const originUrl = req.headers?.origin || branding.originUrl || 'http://localhost:5173';
    const manageLink = booking.token
      ? `${originUrl}/booking/manage?id=${booking.id}&token=${booking.token}`
      : '#';

    // 1. Update Firestore bookings collection if booking.id is present
    try {
      const db = getAdminDb();
      if (db && booking.id) {
        const updateDocData: any = {
          status: 'reschedule_requested',
          updatedAt: new Date(),
          rescheduleProposedBy: proposer,
          proposedDate: targetDate,
          proposedTime: targetTime,
          proposedMeetingType: targetMeetingType,
          proposedMeetingLocation: targetMeetingLocation,
          rescheduleNote: updateNote,
        };
        if (clientPhone) {
          updateDocData.phone = clientPhone;
        }
        await db.collection('bookings').doc(booking.id).set(updateDocData, { merge: true });
      }
    } catch (dbErr) {
      console.warn('[Booking Reschedule] Firestore admin update notice:', dbErr);
    }

    const formatBadge = targetMeetingType === 'in_person'
      ? `🏢 In-Person (${targetMeetingLocation})`
      : targetMeetingType === 'phone'
      ? `📞 Phone Call (${clientPhone || 'Client Phone'})`
      : '🎥 Live Video Call';

    // 2. Dispatch Notifications when proposed by customer
    if (proposer === 'customer') {
      // 2a. Google Chat Alert to Owner
      try {
        const gChatMessage = `🔄 *Appointment Update Request!*\n*Client:* ${clientName}\n*Email:* ${clientEmail}\n*Phone:* ${clientPhone || 'Not provided'}\n*Service:* ${serviceName}\n*Requested Date & Time:* ${targetDate} at ${targetTime}\n*Requested Format:* ${formatBadge}\n${updateNote ? `*Updated Terms / Notes:* "${updateNote}"\n` : ''}👉 Accept & Configure Meeting Place: ${manageLink}\n👉 Or Open Admin Dashboard: ${originUrl}/dashboard`;
        await sendGoogleChatMessage(gChatMessage);
      } catch (gChatErr) {
        console.warn('[Booking Reschedule] Google Chat alert notice:', gChatErr);
      }

      // 2b. SMS Alert to Owner
      try {
        const ownerPhone = process.env.NOTIFICATION_PHONE || process.env.OWNER_PHONE || process.env.ADMIN_PHONE;
        if (ownerPhone) {
          const adminSms = `[Appointment Update] ${clientName} requested updates for ${serviceName} (${formatBadge}) on ${targetDate} at ${targetTime}. Accept & configure: ${manageLink}`;
          await sendSmsWithDetails(ownerPhone, adminSms);
        }
      } catch (smsErr) {
        console.warn('[Booking Reschedule] Admin SMS alert notice:', smsErr);
      }
    }

    // 3. Email Dispatch (Owner and/or Client)
    if (smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: smtpUser,
          pass: smtpPass
        }
      });

      if (proposer === 'customer') {
        // 3a. Owner Notification Email
        const ownerMailOptions = {
          from: `"${businessName} Bookings" <${smtpUser}>`,
          to: ownerEmail,
          subject: `🔄 Appointment Change Request: ${clientName} - ${serviceName}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #09090b; color: #f4f4f5; border-radius: 12px; border: 1px solid #27272a;">
              <h2 style="color: #38bdf8; margin-top: 0;">🔄 Appointment Update Request</h2>
              <p style="font-size: 15px; color: #e4e4e7;"><strong>${clientName}</strong> has requested to update their appointment details or terms:</p>
              
              <div style="background-color: #18181b; padding: 16px; border-radius: 8px; margin: 18px 0; border: 1px solid #27272a; font-size: 14px; line-height: 1.6;">
                <p style="margin: 0 0 8px 0;"><strong style="color: #a1a1aa;">Service:</strong> ${serviceName}</p>
                <p style="margin: 0 0 8px 0;"><strong style="color: #a1a1aa;">Requested Date & Time:</strong> ${targetDate} at ${targetTime}</p>
                <p style="margin: 0 0 8px 0;"><strong style="color: #a1a1aa;">Meeting Format:</strong> ${formatBadge}</p>
                <p style="margin: 0 0 8px 0;"><strong style="color: #a1a1aa;">Client Email:</strong> <a href="mailto:${clientEmail}" style="color: #38bdf8;">${clientEmail}</a></p>
                ${clientPhone ? `<p style="margin: 0 0 8px 0;"><strong style="color: #a1a1aa;">Client Phone:</strong> <a href="tel:${clientPhone}" style="color: #38bdf8;">${clientPhone}</a></p>` : ''}
                ${updateNote ? `<p style="margin: 8px 0 0 0; padding-top: 8px; border-top: 1px solid #27272a;"><strong style="color: #a1a1aa;">Client Terms / Notes:</strong><br/><span style="color: #fef08a;">"${updateNote}"</span></p>` : ''}
              </div>

              <div style="text-align: center; margin: 24px 0;">
                <a href="${manageLink}" style="display: inline-block; padding: 12px 24px; background-color: #38bdf8; color: #09090b; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 14px;">
                  Accept & Configure Meeting Place
                </a>
              </div>
              <p style="font-size: 12px; color: #a1a1aa; text-align: center;">Or open your <a href="${originUrl}/dashboard" style="color: #38bdf8;">Admin Dashboard</a> under Bookings to manage.</p>
            </div>
          `
        };

        // 3b. Client Receipt Email (Confirming we got their update)
        const clientReceiptOptions = {
          from: `"${businessName}" <${smtpUser}>`,
          to: clientEmail,
          subject: `We Received Your Appointment Update Request: ${serviceName}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff; color: #1e293b; border-radius: 12px; border: 1px solid #e2e8f0;">
              <h2 style="color: #0284c7; margin-top: 0;">Appointment Update Received</h2>
              <p style="font-size: 15px; color: #334155;">Hello ${clientName},</p>
              <p style="font-size: 14px; color: #475569; line-height: 1.6;">
                We have received your requested changes for <strong>${serviceName}</strong>. Our team is reviewing the updated details and will confirm with an updated calendar invite shortly.
              </p>
              
              <div style="background-color: #f8fafc; padding: 16px; border-radius: 8px; margin: 18px 0; border: 1px solid #e2e8f0; font-size: 14px; line-height: 1.6;">
                <p style="margin: 0 0 8px 0;"><strong style="color: #64748b;">Requested Date:</strong> ${targetDate}</p>
                <p style="margin: 0 0 8px 0;"><strong style="color: #64748b;">Requested Time:</strong> ${targetTime}</p>
                <p style="margin: 0 0 8px 0;"><strong style="color: #64748b;">Meeting Format:</strong> ${formatBadge}</p>
                ${updateNote ? `<p style="margin: 8px 0 0 0; padding-top: 8px; border-top: 1px solid #e2e8f0;"><strong style="color: #64748b;">Your Notes / Terms:</strong><br/>"${updateNote}"</p>` : ''}
              </div>

              ${booking.token ? `
                <div style="text-align: center; margin: 20px 0;">
                  <a href="${manageLink}" style="display: inline-block; padding: 10px 20px; background-color: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 13px;">
                    View Booking Status
                  </a>
                </div>
              ` : ''}

              <p style="font-size: 13px; color: #94a3b8; margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 12px;">
                Need urgent assistance? Reply directly to this email${branding.phoneFormatted || branding.phone ? ` or call us at ${branding.phoneFormatted || branding.phone}` : ''}.
              </p>
            </div>
          `
        };

        await Promise.allSettled([
          transporter.sendMail(ownerMailOptions),
          transporter.sendMail(clientReceiptOptions)
        ]);
      } else {
        // Proposed by Owner -> notify client with review link
        const clientProposalOptions = {
          from: `"${businessName}" <${smtpUser}>`,
          to: clientEmail,
          subject: `Proposed Reschedule for your ${serviceName} Appointment`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff; color: #1e293b; border-radius: 12px; border: 1px solid #e2e8f0;">
              <h2 style="color: #f59e0b; margin-top: 0;">New Appointment Time Proposed</h2>
              <p style="font-size: 15px; color: #334155;">Hello ${clientName},</p>
              <p style="font-size: 14px; color: #475569; line-height: 1.6;">
                Our team has proposed an updated time or format for your <strong>${serviceName}</strong> appointment:
              </p>
              
              <div style="background-color: #f8fafc; padding: 16px; border-radius: 8px; margin: 18px 0; border: 1px solid #e2e8f0; font-size: 14px; line-height: 1.6;">
                <p style="margin: 0 0 8px 0;"><strong style="color: #64748b;">Proposed Date:</strong> ${targetDate}</p>
                <p style="margin: 0 0 8px 0;"><strong style="color: #64748b;">Proposed Time:</strong> ${targetTime}</p>
                <p style="margin: 0 0 8px 0;"><strong style="color: #64748b;">Format:</strong> ${formatBadge}</p>
                ${updateNote ? `<p style="margin: 8px 0 0 0; padding-top: 8px; border-top: 1px solid #e2e8f0;"><strong style="color: #64748b;">Note:</strong> "${updateNote}"</p>` : ''}
              </div>

              ${booking.token ? `
                <div style="text-align: center; margin: 24px 0;">
                  <a href="${manageLink}" style="display: inline-block; padding: 12px 24px; background-color: #f59e0b; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 14px;">
                    Review, Configure Meeting Place & Accept
                  </a>
                </div>
              ` : ''}
            </div>
          `
        };

        await transporter.sendMail(clientProposalOptions);
      }
    }

    res.status(200).json({ success: true });
  } catch (err: any) {
    console.error('[Booking Reschedule] Error:', err);
    res.status(500).json({ error: err.message || 'Failed to process reschedule request' });
  }
}

