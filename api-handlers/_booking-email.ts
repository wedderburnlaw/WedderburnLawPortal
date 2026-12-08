import nodemailer from 'nodemailer';
import * as ics from 'ics';
import { sendGoogleChatMessage, getNotificationSettings } from './utils/googleChat.js';
import { getBackendBranding } from './utils/brandingHelper.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { booking, meetingType: reqMeetingType, meetingLocation: reqMeetingLocation, location: reqLocation, instructions: reqInstructions } = req.body;
    
    if (!booking || !booking.email) {
      return res.status(400).json({ error: "Missing booking data" });
    }

    const branding = await getBackendBranding();
    const meetingType: 'in_person' | 'phone' | 'video' = reqMeetingType || booking.meetingType || 'in_person';
    const instructions: string = reqInstructions || booking.instructions || '';

    // 1. Resilient Client Name Resolution (NEVER undefined)
    const rawClientName = (
      booking.name ||
      booking.clientName ||
      booking.customerName ||
      [booking.firstName, booking.lastName].filter(Boolean).join(' ') ||
      ''
    ).toString().replace(/undefined/gi, '').trim();
    const clientName = rawClientName || 'Valued Client';

    // 2. Resilient Service Resolution (NEVER undefined)
    const rawServiceName = (
      booking.service ||
      (Array.isArray(booking.services) ? booking.services.filter(Boolean).join(', ') : '') ||
      (typeof booking.services === 'string' ? booking.services : '') ||
      booking.serviceName ||
      booking.title ||
      req.body.roomTitle ||
      ''
    ).toString().replace(/undefined/gi, '').trim();
    const serviceName = rawServiceName || 'Consultation Session';

    // 3. Resilient Date & Time (NEVER undefined)
    const bookingDate = (booking.date || '').toString().replace(/undefined/gi, '').trim() || new Date().toISOString().split('T')[0];
    const bookingTime = (booking.time || '').toString().replace(/undefined/gi, '').trim() || '10:00 AM';

    // 4. Resilient Location & Physical Address Resolution
    const businessHQ = (
      branding.address?.full ||
      'Company Headquarters'
    ).trim();

    let meetingLocation: string = (
      reqMeetingLocation ||
      reqLocation ||
      booking.meetingLocation ||
      booking.proposedMeetingLocation ||
      ''
    ).toString().replace(/undefined/gi, '').trim();

    const originUrl = req.headers?.origin || branding.originUrl || 'http://localhost:5173';

    if (meetingType === 'in_person') {
      if (!meetingLocation || meetingLocation.toLowerCase() === 'main location' || meetingLocation.toLowerCase() === 'business location' || meetingLocation.toLowerCase() === 'business headquarters') {
        meetingLocation = businessHQ;
      }
    } else if (meetingType === 'phone') {
      meetingLocation = booking.phone ? `Phone Call (${booking.phone})` : 'Phone Consultation';
    } else {
      meetingLocation = booking.meetingUrl || (originUrl ? `${originUrl}/call/${booking.id || 'room'}` : `/call/${booking.id || 'room'}`);
    }

    let year = new Date().getFullYear();
    let month = new Date().getMonth() + 1;
    let day = new Date().getDate();
    let hour = new Date().getHours();
    let minute = new Date().getMinutes();

    if (bookingDate && typeof bookingDate === 'string') {
      const dateParts = bookingDate.split('-').map(Number);
      if (dateParts.length === 3 && !isNaN(dateParts[0]) && !isNaN(dateParts[1]) && !isNaN(dateParts[2])) {
        [year, month, day] = dateParts;
      }
    }

    if (bookingTime && typeof bookingTime === 'string') {
      const timeParts = bookingTime.split(':').map(Number);
      if (timeParts.length >= 2 && !isNaN(timeParts[0]) && !isNaN(timeParts[1])) {
        [hour, minute] = timeParts;
      }
    }

    const meetingUrl = booking.meetingUrl || (originUrl ? `${originUrl}/call/${booking.id || 'room'}` : `/call/${booking.id || 'room'}`);
    const businessName = branding.businessName || '71';
    const contactEmail = branding.email || process.env.SMTP_USER || process.env.EMAIL_USER || 'admin@seventy1.net';

    // Build format-specific ICS event details
    let icsLocation = meetingLocation;
    let icsDescription = `Your appointment for ${serviceName} has been confirmed!\n\n`;

    if (meetingType === 'in_person') {
      icsLocation = meetingLocation || businessHQ;
      icsDescription += `Format: In-Person Appointment\nLocation: ${icsLocation}\n`;
      if (instructions) icsDescription += `Client Instructions: ${instructions}\n`;
    } else if (meetingType === 'phone') {
      icsLocation = `Phone Consultation (${booking.phone || 'Provided Number'})`;
      icsDescription += `Format: Phone Consultation\nWe will call you at: ${booking.phone || 'your phone number'}\n`;
      if (instructions) icsDescription += `Client Instructions: ${instructions}\n`;
    } else {
      icsLocation = meetingUrl;
      icsDescription += `Format: Live Video Call\nJoin Video Room: ${meetingUrl}\n`;
      if (instructions) icsDescription += `Client Instructions: ${instructions}\n`;
    }

    if (booking.notes) {
      icsDescription += `\nYour Notes: ${booking.notes}`;
    }

    // Create ICS Event (resilient fallback)
    let formattedIcs: string | null = null;
    try {
      const event: ics.EventAttributes = {
        title: `Confirmed: ${serviceName} with ${businessName}`,
        description: icsDescription,
        location: icsLocation,
        url: meetingType === 'video' ? meetingUrl : originUrl,
        start: [year, month, day, hour, minute],
        startOutputType: 'local',
        duration: { hours: 1 },
        status: 'CONFIRMED',
        busyStatus: 'BUSY',
        organizer: { name: businessName, email: contactEmail },
        attendees: [
          { name: clientName, email: booking.email, rsvp: true, partstat: 'ACCEPTED', role: 'REQ-PARTICIPANT' }
        ]
      };

      const { error, value } = ics.createEvent(event);
      if (!error && value) {
        formattedIcs = value
          .replace('BEGIN:VEVENT', 'X-WR-TIMEZONE:America/New_York\r\nBEGIN:VEVENT')
          .replace('DTSTART:', 'DTSTART;TZID=America/New_York:');
      }
    } catch (icsErr) {
      console.warn('ICS generation skipped or warning:', icsErr);
    }

    // Initialize Nodemailer credentials
    const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
    const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

    const isVideoInvite = req.body.type === 'video_invite' || (!booking.token && !booking.id && booking.meetingUrl);
    const manageLink = booking.token 
      ? `${originUrl}/booking/manage?id=${booking.id}&token=${booking.token}`
      : '#';

    // Build format-specific HTML body
    let meetingFormatBadge = '🏢 In-Person Appointment';
    let formatColor = '#10b981'; // green
    let meetingDetailsHtml = '';
    let actionButtonsHtml = '';

    if (meetingType === 'in_person') {
      meetingFormatBadge = '🏢 In-Person Appointment';
      formatColor = '#10b981';
      meetingDetailsHtml = `
        <div style="background-color: #18181b; padding: 20px; border-radius: 12px; border-left: 4px solid #10b981; margin: 20px 0;">
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>📅 Date:</strong> ${bookingDate}</p>
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>⏰ Time:</strong> ${bookingTime}</p>
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>💼 Service:</strong> ${serviceName}</p>
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>🏢 Format:</strong> In-Person Meeting</p>
          <div style="background-color: #09090b; padding: 14px 16px; border-radius: 8px; border: 1px solid #27272a; margin: 12px 0 10px 0;">
            <p style="margin: 0 0 4px 0; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #10b981; font-weight: bold;">
              📍 Meeting Location & Address:
            </p>
            <p style="margin: 0; font-size: 15px; font-weight: bold; color: #ffffff; line-height: 1.4;">
              ${meetingLocation}
            </p>
          </div>
          ${instructions ? `<p style="margin: 0 0 8px 0; color: #a7f3d0; font-size: 14px;"><strong>Client Instructions:</strong> ${instructions}</p>` : ''}
          ${booking.notes ? `<p style="margin: 0; color: #a1a1aa; font-size: 14px;"><strong>Your Request Notes:</strong> "${booking.notes}"</p>` : ''}
        </div>
      `;
      actionButtonsHtml = `
        <div style="margin: 24px 0; text-align: center; display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
          <a href="https://maps.google.com/?q=${encodeURIComponent(meetingLocation)}" style="display: inline-block; background-color: #10b981; color: #09090b; font-weight: bold; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-size: 14px;">
            📍 Get Directions (Google Maps)
          </a>
          ${booking.token ? `
            <a href="${manageLink}" style="display: inline-block; background-color: #27272a; color: #f4f4f5; font-weight: bold; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-size: 14px;">
              Manage Appointment
            </a>
          ` : ''}
        </div>
      `;
    } else if (meetingType === 'phone') {
      meetingFormatBadge = '📞 Phone Consultation';
      formatColor = '#38bdf8'; // sky blue
      meetingDetailsHtml = `
        <div style="background-color: #18181b; padding: 20px; border-radius: 12px; border-left: 4px solid #38bdf8; margin: 20px 0;">
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>📅 Date:</strong> ${bookingDate}</p>
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>⏰ Time:</strong> ${bookingTime}</p>
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>💼 Service:</strong> ${serviceName}</p>
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>📞 Format:</strong> Direct Phone Consultation</p>
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>Phone Number:</strong> ${booking.phone || 'Your provided number'}</p>
          <p style="margin: 0 0 8px 0; color: #38bdf8; font-weight: bold;">Our team will call you directly at the scheduled time.</p>
          ${instructions ? `<p style="margin: 0 0 8px 0; color: #bae6fd; font-size: 14px;"><strong>Instructions:</strong> ${instructions}</p>` : ''}
          ${booking.notes ? `<p style="margin: 0; color: #a1a1aa; font-size: 14px;"><strong>Your Request Notes:</strong> "${booking.notes}"</p>` : ''}
        </div>
      `;
      actionButtonsHtml = `
        <div style="margin: 24px 0; text-align: center; display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
          ${booking.token ? `
            <a href="${manageLink}" style="display: inline-block; background-color: #27272a; color: #f4f4f5; font-weight: bold; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-size: 14px;">
              Manage Appointment
            </a>
          ` : ''}
        </div>
      `;
    } else {
      meetingFormatBadge = '🎥 Live Video Consultation';
      formatColor = '#f59e0b'; // amber
      meetingDetailsHtml = `
        <div style="background-color: #18181b; padding: 20px; border-radius: 12px; border-left: 4px solid #f59e0b; margin: 20px 0;">
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>📅 Date:</strong> ${bookingDate}</p>
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>⏰ Time:</strong> ${bookingTime}</p>
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>💼 Service:</strong> ${serviceName}</p>
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>🎥 Format:</strong> Secure WebRTC Video Conference</p>
          <p style="margin: 0 0 10px 0; font-size: 15px;"><strong>Video Room Link:</strong> <a href="${meetingUrl}" style="color: #f59e0b; text-decoration: underline;">${meetingUrl}</a></p>
          ${instructions ? `<p style="margin: 0 0 8px 0; color: #fde68a; font-size: 14px;"><strong>Instructions:</strong> ${instructions}</p>` : ''}
          ${booking.notes ? `<p style="margin: 0; color: #a1a1aa; font-size: 14px;"><strong>Your Request Notes:</strong> "${booking.notes}"</p>` : ''}
        </div>
      `;
      actionButtonsHtml = `
        <div style="margin: 24px 0; text-align: center; display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
          <a href="${meetingUrl}" style="display: inline-block; background-color: #f59e0b; color: #09090b; font-weight: bold; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-size: 14px;">
            📹 Join Video Call
          </a>
          ${booking.token ? `
            <a href="${manageLink}" style="display: inline-block; background-color: #27272a; color: #f4f4f5; font-weight: bold; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-size: 14px;">
              Manage Appointment
            </a>
          ` : ''}
        </div>
      `;
    }

    const mailOptions = isVideoInvite ? {
      from: `"${businessName}" <${smtpUser || contactEmail}>`,
      to: booking.email,
      subject: `Video Meeting Invitation: ${serviceName}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 28px; background-color: #09090b; color: #f4f4f5; border-radius: 16px; border: 1px solid #27272a;">
          <div style="text-align: center; margin-bottom: 24px;">
            <div style="display: inline-block; padding: 8px 16px; background-color: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 9999px; color: #f59e0b; font-size: 13px; font-weight: bold; margin-bottom: 12px;">
              Live Video Meeting
            </div>
            <h2 style="color: #f4f4f5; font-size: 24px; margin: 0; font-weight: 800;">You're Invited to a Video Call</h2>
            <p style="color: #a1a1aa; font-size: 15px; margin: 6px 0 0 0;">${businessName}</p>
          </div>

          <p style="font-size: 15px; color: #e4e4e7; line-height: 1.6;">
            Hi <strong>${clientName}</strong>,
          </p>
          <p style="font-size: 15px; color: #e4e4e7; line-height: 1.6;">
            You have been invited to join the private video conference room for <strong>${serviceName}</strong>.
          </p>
          
          <div style="background-color: #18181b; padding: 20px; border-radius: 12px; border-left: 4px solid #f59e0b; margin: 24px 0;">
            <p style="margin: 0 0 10px 0; font-size: 14px; color: #f4f4f5;">
              <strong>Session:</strong> ${serviceName}
            </p>
            <p style="margin: 0 0 10px 0; font-size: 14px; color: #a1a1aa;">
              <strong>Date & Time:</strong> ${bookingDate} at ${bookingTime}
            </p>
            <p style="margin: 0; font-size: 14px; color: #a1a1aa;">
              <strong>Access:</strong> 1-Click Secure WebRTC • No downloads or plugins required
            </p>
          </div>

          <div style="margin: 32px 0 24px 0; text-align: center;">
            <a href="${meetingUrl}" style="display: inline-block; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #09090b; font-weight: 800; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-size: 16px; box-shadow: 0 4px 14px rgba(245, 158, 11, 0.3);">
              🎥 Enter Video Room Now
            </a>
          </div>

          <p style="font-size: 13px; color: #71717a; text-align: center; margin: 0 0 16px 0;">
            Direct link: <a href="${meetingUrl}" style="color: #f59e0b; text-decoration: underline;">${meetingUrl}</a>
          </p>

          <div style="margin-top: 28px; padding-top: 20px; border-top: 1px solid #27272a; font-size: 12px; color: #71717a; text-align: center; line-height: 1.6;">
            <strong style="color: #f4f4f5;">${businessName}</strong><br/>
            <span>📍 ${businessHQ}</span><br/>
            Peer-to-peer encrypted & private. Works directly inside Safari, Chrome, Edge, and mobile browsers.<br/>
            &copy; ${new Date().getFullYear()} ${businessName}
          </div>
        </div>
      `,
      attachments: formattedIcs ? [
        {
          filename: 'meeting-invite.ics',
          content: formattedIcs,
          contentType: 'text/calendar'
        }
      ] : []
    } : {
      from: `"${businessName} Bookings" <${smtpUser || contactEmail}>`,
      to: booking.email,
      subject: `Booking Confirmed: ${serviceName} [${meetingFormatBadge}]`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background-color: #09090b; color: #f4f4f5; border-radius: 12px; border: 1px solid #27272a;">
          <div style="display: inline-block; padding: 6px 12px; background-color: ${formatColor}20; border: 1px solid ${formatColor}40; border-radius: 9999px; color: ${formatColor}; font-size: 12px; font-weight: bold; margin-bottom: 12px;">
            ${meetingFormatBadge}
          </div>
          <h2 style="color: ${formatColor}; margin-top: 0; font-size: 22px;">✓ Appointment Confirmed!</h2>
          <p style="font-size: 15px; color: #e4e4e7; line-height: 1.6;">Hi ${clientName},</p>
          <p style="font-size: 15px; color: #e4e4e7; line-height: 1.6;">Your appointment for <strong>${serviceName}</strong> has been officially confirmed.</p>
          
          ${meetingDetailsHtml}

          ${actionButtonsHtml}

          <p style="font-size: 13px; color: #a1a1aa; line-height: 1.5;">
            A calendar invitation (<code>.ics</code>) is attached to this email. You can add it directly to Apple Calendar, Google Calendar, or Outlook with one tap.
          </p>

          <div style="margin-top: 28px; padding-top: 20px; border-top: 1px solid #27272a; font-size: 12px; color: #a1a1aa; text-align: center; line-height: 1.6;">
            <p style="margin: 0 0 4px 0; font-weight: bold; color: #f4f4f5; font-size: 13px;">${businessName}</p>
            <p style="margin: 0 0 4px 0;">📍 ${businessHQ}</p>
            <p style="margin: 0; color: #71717a;">
              ${branding.phone ? `Phone: ${branding.phoneFormatted || branding.phone} • ` : ''}
              Email: <a href="mailto:${contactEmail}" style="color: #38bdf8; text-decoration: none;">${contactEmail}</a>
            </p>
          </div>
        </div>
      `,
      attachments: formattedIcs ? [
        {
          filename: 'invite.ics',
          content: formattedIcs,
          contentType: 'text/calendar'
        }
      ] : []
    };

    if (smtpUser && smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: smtpUser,
            pass: smtpPass
          },
          connectionTimeout: 8000,
          greetingTimeout: 8000,
          socketTimeout: 10000
        });
        await transporter.sendMail(mailOptions);
      } catch (mailErr) {
        console.warn('Could not send confirmation email via nodemailer:', mailErr);
      }
    } else {
      console.log('Mocking email send because SMTP credentials not set:', mailOptions.to);
    }

    // Direct Firestore status and configuration update
    if (booking.id) {
      try {
        const { getAdminDb } = await import('./utils/firebaseAdmin.js');
        const db = getAdminDb();
        if (db) {
          await db.collection('bookings').doc(booking.id).update({
            status: 'confirmed',
            confirmedAt: new Date(),
            meetingType,
            meetingLocation,
            service: serviceName,
            name: clientName,
            instructions
          });
        }
      } catch (dbErr) {
        console.warn('Could not update booking in Firestore admin db:', dbErr);
      }
    }

    // Google Chat Confirmation notification
    try {
      const gChatMsg = `✅ *Booking Confirmed:*\n*Client:* ${clientName} (${booking.email})\n*Service:* ${serviceName}\n*Date & Time:* ${bookingDate} at ${bookingTime}\n*Format:* ${meetingType === 'in_person' ? '🏢 In-Person (' + meetingLocation + ')' : meetingType === 'phone' ? '📞 Phone (' + (booking.phone || '') + ')' : '🎥 Video'}\n${instructions ? `*Instructions:* ${instructions}` : ''}`;
      await sendGoogleChatMessage(gChatMsg);
    } catch (gcErr) {
      console.warn('Google Chat notice failed:', gcErr);
    }

    // Client SMS Opt-In Notification if requested
    try {
      if (booking.phone && booking.smsOptIn === true) {
        const { getAdminDb } = await import('./utils/firebaseAdmin.js');
        const { sendSmsMessage } = await import('./utils/smsHelper.js');
        
        const db = getAdminDb();
        if (db) {
          await db.collection('sms_subscribers').doc(booking.phone.replace(/[^0-9]/g, '')).set({
            phone: booking.phone,
            name: clientName,
            email: booking.email,
            optedInAt: new Date().toISOString()
          }, { merge: true });
        }

        const formatDetails = meetingType === 'in_person'
          ? `In-Person at ${meetingLocation}`
          : meetingType === 'phone'
          ? 'Phone Call'
          : `Video Link: ${meetingUrl}`;

        const clientMsg = `Confirmed: ${serviceName} on ${bookingDate} at ${bookingTime}. Format: ${formatDetails}. Thank you for booking with ${businessName}!`;
        await sendSmsMessage(booking.phone, clientMsg);
      }
    } catch (smsErr) {
      console.warn("SMS notification skipped or failed:", smsErr);
    }

    return res.status(200).json({ success: true, message: 'Booking confirmed and invite sent' });

  } catch (err: any) {
    console.error("Booking Email Error:", err);
    res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
}
