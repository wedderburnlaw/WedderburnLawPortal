import { getAdminDb } from './utils/firebaseAdmin.js';
import nodemailer from 'nodemailer';
import * as ics from 'ics';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { sendGoogleChatMessage } from './utils/googleChat.js';
import { sendSmsWithDetails } from './utils/smsHelper.js';
import { getBackendBranding } from './utils/brandingHelper.js';

function getServiceAccount() {
  try {
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      try {
        return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
      } catch (e) {
        return JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT, 'base64').toString('utf8'));
      }
    }
    const localPath = path.join(process.cwd(), 'api', 'firebase-service-account.json');
    if (fs.existsSync(localPath)) {
      return JSON.parse(fs.readFileSync(localPath, 'utf8'));
    }
  } catch (e) {
    console.error("Failed to load service account credentials in _booking-request:", e);
  }
  return null;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const {
      name,
      email,
      phone,
      services,
      date,
      time,
      notes,
      smsOptIn,
      price,
      paidAmount,
      paymentStatus,
      paymentIntentId,
      meetingType,
      meetingLocation,
      customLocation,
      locationChoice,
      autoConfirm,
      adminBooking,
      adminEmail,
    } = req.body || {};

    const isAutoConfirmed = Boolean(autoConfirm);
    const rawName = (name || (req.body && req.body.clientName) || (req.body && req.body.customerName) || '').toString().replace(/undefined/gi, '').trim();
    const cleanName = rawName || 'Valued Client';
    const cleanEmail = (email || '').toString().replace(/undefined/gi, '').trim().toLowerCase();
    const cleanPhone = (phone || '').toString().replace(/undefined/gi, '').trim();
    const cleanDate = (date || '').toString().replace(/undefined/gi, '').trim();
    const cleanTime = (time || '').toString().replace(/undefined/gi, '').trim();
    const cleanNotes = (notes || '').toString().replace(/undefined/gi, '').trim();
    const bookingPrice = Number(price || 0);
    const bookingPaidAmount = Number(paidAmount || (paymentStatus === 'paid' ? bookingPrice : 0));
    const bookingPaymentStatus = paymentStatus || (bookingPrice > 0 ? (bookingPaidAmount >= bookingPrice ? 'paid' : 'partial') : 'free');
    const bookingDocStatus = (bookingPaymentStatus === 'paid' || isAutoConfirmed) ? 'confirmed' : 'pending';
    const rawServicesList = Array.isArray(services) && services.length > 0
      ? services.filter(Boolean).map((s: any) => String(s).replace(/undefined/gi, '').trim()).filter(Boolean)
      : typeof services === 'string' && services.trim()
        ? [services.trim().replace(/undefined/gi, '').trim()]
        : ['Consultation Session'];
    const servicesList = rawServicesList.length > 0 ? rawServicesList : ['Consultation Session'];

    const cleanMeetingType: 'in_person' | 'phone' | 'video' = 
      meetingType === 'phone' || meetingType === 'video' ? meetingType : 'in_person';

    const db = getAdminDb();
    const branding = await getBackendBranding(db);
    const defaultAddress = (branding.address?.full || 'Company Headquarters').trim();
    let cleanMeetingLocation = (meetingLocation || customLocation || '').toString().replace(/undefined/gi, '').trim();
    if (!cleanMeetingLocation || cleanMeetingLocation === 'Main Location' || cleanMeetingLocation === 'Business Location' || cleanMeetingLocation === 'Business Headquarters') {
      if (cleanMeetingType === 'in_person') {
        cleanMeetingLocation = locationChoice === 'custom' ? 'Client Location (Pending Confirmation)' : defaultAddress;
      } else if (cleanMeetingType === 'phone') {
        cleanMeetingLocation = cleanPhone ? `Direct Phone Call (${cleanPhone})` : 'Phone Consultation';
      } else {
        cleanMeetingLocation = 'Live Video Room';
      }
    }

    if (!cleanName) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    if (!cleanEmail) {
      return res.status(400).json({ error: 'Email address is required.' });
    }
    if (!cleanDate) {
      return res.status(400).json({ error: 'Preferred date is required.' });
    }
    if (!cleanTime) {
      return res.status(400).json({ error: 'Preferred time is required.' });
    }

    const businessName = branding.businessName || 'Bookings';
    const businessEmail = branding.email || process.env.EMAIL_USER || process.env.SMTP_USER || 'info@domain.com';
    const ownerEmail = process.env.NOTIFICATION_EMAIL || businessEmail;
    const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
    const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

    let bookingId = `booking_${Date.now()}`;
    const now = new Date().toISOString();
    const bookingToken = crypto.randomUUID();
    const originUrl = req.headers?.origin || branding.originUrl || 'http://localhost:5173';
    const manageLink = `${originUrl}/booking/manage?id=${bookingId}&token=${bookingToken}`;

    if (db) {
      try {
        const bookingRef = db.collection('bookings').doc();
        bookingId = bookingRef.id;

        const meetingRoomId = bookingId;
        const meetingUrl = `${originUrl}/call/${bookingId}`;

        const bookingDocData: any = {
          id: bookingId,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          services: servicesList,
          service: servicesList.join(', '),
          date: cleanDate,
          time: cleanTime,
          notes: cleanNotes,
          smsOptIn: Boolean(smsOptIn),
          meetingType: cleanMeetingType,
          locationChoice: locationChoice || (cleanMeetingType === 'in_person' ? 'store' : null),
          meetingLocation: cleanMeetingLocation,
          price: bookingPrice,
          paidAmount: bookingPaidAmount,
          paymentStatus: bookingPaymentStatus,
          paymentIntentId: paymentIntentId || '',
          status: bookingDocStatus,
          confirmedAt: isAutoConfirmed ? now : null,
          bookedByAdmin: Boolean(adminBooking || isAutoConfirmed),
          adminEmail: adminEmail || null,
          meetingRoomId,
          meetingUrl,
          createdAt: now,
          timestamp: now,
          locationId: 'main_store',
          source: isAutoConfirmed ? 'admin_manual_booking' : 'booking_page',
          token: bookingToken,
          calendarUid: `${Date.now()}_${Math.random().toString(36).substring(7)}@${branding.domain || 'localhost'}`
        };

        await bookingRef.set(bookingDocData);

        // If auto-confirmed by admin, automatically insert event into Google Calendar
        if (isAutoConfirmed) {
          try {
            const serviceAccount = getServiceAccount();
            if (serviceAccount) {
              const settingsDoc = await db.collection('settings').doc('availability').get();
              const availability = settingsDoc.data() || {};
              let googleCalendarId = availability.googleCalendarId;
              if (!googleCalendarId || typeof googleCalendarId !== 'string' || googleCalendarId.startsWith('http://') || googleCalendarId.startsWith('https://') || googleCalendarId.includes('/')) {
                googleCalendarId = process.env.VITE_CONTACT_EMAIL || process.env.EMAIL_USER || 'admin@seventy1.net';
              }

              if (googleCalendarId) {
                const { google } = await import('googleapis');
                const gAuth = new google.auth.GoogleAuth({
                  credentials: serviceAccount,
                  scopes: ['https://www.googleapis.com/auth/calendar.events'],
                });
                const gcal = google.calendar({ version: 'v3', auth: gAuth });

                const startTimeString = `${cleanDate}T${cleanTime}:00`;
                const [y, m, d] = cleanDate.split('-').map(Number);
                const [h, min] = cleanTime.split(':').map(Number);
                const startObj = new Date(y, m - 1, d, h, min);
                const endObj = new Date(startObj.getTime() + 60 * 60000);
                const endYear = endObj.getFullYear();
                const endMonth = String(endObj.getMonth() + 1).padStart(2, '0');
                const endDay = String(endObj.getDate()).padStart(2, '0');
                const endHour = String(endObj.getHours()).padStart(2, '0');
                const endMinute = String(endObj.getMinutes()).padStart(2, '0');
                const endTimeString = `${endYear}-${endMonth}-${endDay}T${endHour}:${endMinute}:00`;

                const calEvent = {
                  summary: `Confirmed: ${servicesList.join(', ')} with ${cleanName}`,
                  location: cleanMeetingLocation,
                  description: `Customer: ${cleanName}\nEmail: ${cleanEmail}\nPhone: ${cleanPhone || 'N/A'}\nFormat / Location: ${cleanMeetingLocation}\n\nNotes: ${cleanNotes || 'None'}`,
                  start: {
                    dateTime: startTimeString,
                    timeZone: 'America/New_York',
                  },
                  end: {
                    dateTime: endTimeString,
                    timeZone: 'America/New_York',
                  },
                  attendees: [{ email: cleanEmail }],
                  reminders: { useDefault: true },
                };

                const gcalRes = await gcal.events.insert({
                  calendarId: googleCalendarId,
                  requestBody: calEvent,
                  sendUpdates: 'all',
                });

                if (gcalRes.data?.id) {
                  await bookingRef.update({
                    googleCalendarEventId: gcalRes.data.id,
                    googleCalendarLink: gcalRes.data.htmlLink || null,
                  });
                }
              }
            }
          } catch (gcalErr) {
            console.warn('[Booking Request] Google Calendar auto-insert warning:', gcalErr);
          }
        }

        // Record customer in CRM
        const customerRef = db.collection('pos_customers').doc(cleanEmail);
        const existingCustomer = await customerRef.get();
        const existingData = existingCustomer.exists ? existingCustomer.data() : {};
        const currentSpent = Number(existingData.totalSpent || 0);
        const newTotalSpent = currentSpent + bookingPaidAmount;

        await customerRef.set({
          firstName: cleanName.split(' ')[0] || cleanName,
          lastName: cleanName.split(' ').slice(1).join(' ') || '',
          email: cleanEmail,
          phone: cleanPhone || existingData?.phone || '',
          lastBookingDate: cleanDate,
          leadType: 'booking_request',
          source: 'booking_modal',
          updatedAt: new Date(),
          isLead: true,
          totalSpent: newTotalSpent,
          customRequest: cleanNotes || servicesList.join(', '),
          services: servicesList,
          tags: Array.from(new Set([...(existingData?.tags || []), 'Booking Request', ...servicesList]))
        }, { merge: true });
      } catch (dbErr) {
        console.error('Failed to write booking to Firestore Admin DB:', dbErr);
      }
    }

    // Format description for alerts
    const formatBadge = cleanMeetingType === 'in_person'
      ? `🏢 In-Person (${cleanMeetingLocation})`
      : cleanMeetingType === 'phone'
      ? `📞 Phone Call (${cleanPhone || 'Provided Number'})`
      : '🎥 Live Video Room';

    // Dispatch Real-Time Google Chat & SMS Webhook Notifications
    try {
      const gChatMessage = `📅 *New Booking Request Received!*\n*Client:* ${cleanName}\n*Email:* ${cleanEmail}\n*Phone:* ${cleanPhone || 'Not provided'}\n*Date & Time:* ${cleanDate} at ${cleanTime}\n*Service(s):* ${servicesList.join(', ')}\n*Preferred Format:* ${formatBadge}\n${cleanNotes ? `*Notes:* "${cleanNotes}"\n` : ''}👉 Accept & Configure Meeting Place: ${manageLink}\n👉 Or Open Admin Dashboard: ${originUrl}/dashboard`;
      await sendGoogleChatMessage(gChatMessage);
    } catch (gChatErr) {
      console.warn('[Booking Request] Google Chat alert notice:', gChatErr);
    }

    try {
      const ownerPhone = process.env.NOTIFICATION_PHONE || process.env.OWNER_PHONE || process.env.ADMIN_PHONE;
      if (ownerPhone) {
        const adminSms = `[Booking Request] ${cleanName} requested ${servicesList.join(', ')} (${formatBadge}) on ${cleanDate} at ${cleanTime}. Accept & configure: ${manageLink}`;
        await sendSmsWithDetails(ownerPhone, adminSms);
      }
    } catch (smsErr) {
      console.warn('[Booking Request] Admin SMS alert notice:', smsErr);
    }

    let ownerEmailSent = false;
    let clientEmailSent = false;

    if (smtpUser && smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: smtpUser,
            pass: smtpPass
          }
        });

        // 1. Send Alert Email to Owner
        const ownerMailOptions = {
          from: `"${businessName} Bookings" <${smtpUser}>`,
          to: ownerEmail,
          subject: `📅 New Booking Request: ${cleanName} (${cleanDate} at ${cleanTime}) [${cleanMeetingType === 'in_person' ? 'In-Person' : cleanMeetingType === 'phone' ? 'Phone' : 'Video'}]`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #09090b; color: #f4f4f5; border-radius: 12px; border: 1px solid #27272a;">
              <h2 style="color: #f59e0b; margin-top: 0;">📅 New Appointment Request</h2>
              <p style="font-size: 15px; color: #e4e4e7;">A new meeting request has been submitted through the booking form:</p>
              
              <div style="background-color: #18181b; padding: 16px; border-radius: 8px; border-left: 4px solid #f59e0b; margin: 20px 0;">
                <p style="margin: 0 0 8px 0;"><strong>Client:</strong> ${cleanName}</p>
                <p style="margin: 0 0 8px 0;"><strong>Email:</strong> <a href="mailto:${cleanEmail}" style="color: #f59e0b;">${cleanEmail}</a></p>
                <p style="margin: 0 0 8px 0;"><strong>Phone:</strong> ${cleanPhone || 'Not provided'}</p>
                <p style="margin: 0 0 8px 0;"><strong>Service(s):</strong> ${servicesList.join(', ')}</p>
                <p style="margin: 0 0 8px 0;"><strong>Preferred Format:</strong> ${formatBadge}</p>
                <p style="margin: 0 0 8px 0;"><strong>Meeting Details / Location:</strong> ${cleanMeetingLocation}</p>
                <p style="margin: 0 0 8px 0;"><strong>Preferred Date:</strong> ${cleanDate}</p>
                <p style="margin: 0 0 8px 0;"><strong>Preferred Time:</strong> ${cleanTime}</p>
                ${cleanNotes ? `<p style="margin: 0;"><strong>Client Notes:</strong> ${cleanNotes}</p>` : ''}
              </div>

              <div style="text-align: center; margin: 24px 0;">
                <a href="${manageLink}" style="display: inline-block; padding: 12px 24px; background-color: #f59e0b; color: #09090b; font-weight: bold; text-decoration: none; border-radius: 8px; font-size: 14px;">
                  Accept & Configure Meeting Place
                </a>
              </div>

              <p style="font-size: 13px; color: #a1a1aa; text-align: center;">Or open your <a href="${originUrl}/dashboard" style="color: #f59e0b;">Admin Dashboard</a> under Bookings to manage.</p>
            </div>
          `
        };

        await transporter.sendMail(ownerMailOptions);
        ownerEmailSent = true;

        // 2. Generate Calendar Invite (.ics) for Client
        let calendarAttachment: any = null;
        try {
          const [year, month, day] = cleanDate.split('-').map(Number);
          const [hour, minute] = cleanTime.split(':').map(Number);
          const clientMeetingLink = `${req.headers?.origin || process.env.VITE_APP_URL || originUrl}/call/${bookingId}`;
          if (!isNaN(year) && !isNaN(month) && !isNaN(day) && !isNaN(hour) && !isNaN(minute)) {
            const event: ics.EventAttributes = {
              title: isAutoConfirmed
                ? `Confirmed: ${servicesList.join(', ')} with ${businessName}`
                : `Requested: ${servicesList.join(', ')} with ${businessName}`,
              description: isAutoConfirmed
                ? `Confirmed appointment with ${businessName}.\nServices: ${servicesList.join(', ')}\nFormat: ${formatBadge}\nNotes: ${cleanNotes || 'None'}\n\nWe look forward to meeting with you!`
                : `Appointment request with ${businessName}.\nServices: ${servicesList.join(', ')}\nFormat: ${formatBadge}\nNotes: ${cleanNotes || 'None'}\n\nOur team is reviewing your requested appointment and will confirm shortly.`,
              location: cleanMeetingType === 'in_person' ? cleanMeetingLocation : (cleanMeetingType === 'video' ? clientMeetingLink : `Phone Consultation (${cleanPhone})`),
              url: clientMeetingLink,
              start: [year, month, day, hour, minute],
              startOutputType: 'local',
              duration: { hours: 1 },
              status: isAutoConfirmed ? 'CONFIRMED' : 'TENTATIVE',
              busyStatus: 'BUSY',
              organizer: { name: businessName, email: businessEmail },
              attendees: [
                { name: cleanName, email: cleanEmail, rsvp: true, role: 'REQ-PARTICIPANT' }
              ]
            };
            const { error, value } = ics.createEvent(event);
            if (!error && value) {
              const formattedIcs = value
                .replace('BEGIN:VEVENT', 'X-WR-TIMEZONE:America/New_York\r\nBEGIN:VEVENT')
                .replace('DTSTART:', 'DTSTART;TZID=America/New_York:');
              calendarAttachment = {
                filename: isAutoConfirmed ? 'confirmed_calendar_invite.ics' : 'meeting_request.ics',
                content: formattedIcs,
                contentType: 'text/calendar'
              };
            }
          }
        } catch (icsErr) {
          console.warn('ICS generation warning:', icsErr);
        }

        // 3. Send Confirmation / Receipt to Client
        const clientMeetingLink = `${req.headers?.origin || process.env.VITE_APP_URL || originUrl}/call/${bookingId}`;
        const clientMailOptions: any = {
          from: `"${businessName}" <${smtpUser}>`,
          to: cleanEmail,
          subject: isAutoConfirmed
            ? `Confirmed: ${servicesList.join(', ')} Appointment with ${businessName} (${cleanDate} at ${cleanTime})`
            : `Meeting Request Received - ${businessName}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #09090b; color: #f4f4f5; border-radius: 12px; border: 1px solid #27272a;">
              <h2 style="color: ${isAutoConfirmed ? '#10b981' : '#f59e0b'}; margin-top: 0;">Hi ${cleanName},</h2>
              <p style="font-size: 15px; color: #e4e4e7; line-height: 1.6;">
                ${isAutoConfirmed
                  ? `Your appointment with <strong>${businessName}</strong> has been officially confirmed! An invitation (.ics) has been attached to easily add this session to your calendar.`
                  : `Thank you for requesting an appointment with <strong>${businessName}</strong>. We've received your details and are reviewing your booking. You will receive an official confirmation email shortly with full meeting details.`}
              </p>
              
              <div style="background-color: #18181b; padding: 16px; border-radius: 8px; border-left: 4px solid ${isAutoConfirmed ? '#10b981' : '#f59e0b'}; margin: 20px 0;">
                <p style="margin: 0 0 8px 0;"><strong>Date:</strong> ${cleanDate}</p>
                <p style="margin: 0 0 8px 0;"><strong>Time:</strong> ${cleanTime}</p>
                <p style="margin: 0 0 8px 0;"><strong>Service(s):</strong> ${servicesList.join(', ')}</p>
                <p style="margin: 0 0 8px 0;"><strong>Format:</strong> ${formatBadge}</p>
                <p style="margin: 0 0 8px 0;"><strong>Status:</strong> ${isAutoConfirmed ? '<span style="color: #10b981; font-weight: bold;">Confirmed ✅</span>' : 'Under Review (Confirmation Pending)'}</p>
                ${cleanNotes ? `<p style="margin: 0;"><strong>Notes:</strong> ${cleanNotes}</p>` : ''}
              </div>

              ${cleanMeetingType === 'video' ? `
                <div style="background-color: #121215; padding: 14px; border-radius: 8px; border: 1px solid #27272a; margin: 16px 0;">
                  <p style="font-size: 13px; color: #a1a1aa; margin: 0; line-height: 1.5;">
                    💡 <em>Virtual session:</em> Your private video room link will be: <a href="${clientMeetingLink}" style="color: #f59e0b; text-decoration: underline;">${clientMeetingLink}</a>.
                  </p>
                </div>
              ` : cleanMeetingType === 'in_person' ? `
                <div style="background-color: #18181b; padding: 16px; border-radius: 8px; border-left: 4px solid #10b981; margin: 16px 0;">
                  <p style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #10b981; margin: 0 0 4px 0; font-weight: bold;">
                    📍 Physical Meeting Location:
                  </p>
                  <p style="font-size: 15px; color: #ffffff; margin: 0; font-weight: bold; line-height: 1.4;">
                    ${cleanMeetingLocation}
                  </p>
                  <div style="margin-top: 10px;">
                    <a href="https://maps.google.com/?q=${encodeURIComponent(cleanMeetingLocation)}" style="color: #10b981; font-size: 12px; text-decoration: underline;">
                      Open in Google Maps &rarr;
                    </a>
                  </div>
                </div>
              ` : `
                <div style="background-color: #121215; padding: 14px; border-radius: 8px; border: 1px solid #27272a; margin: 16px 0;">
                  <p style="font-size: 13px; color: #a1a1aa; margin: 0; line-height: 1.5;">
                    📞 <em>Phone Consultation:</em> Our team will call you directly at ${cleanPhone || 'your provided phone number'}.
                  </p>
                </div>
              `}

              <div style="text-align: center; margin: 24px 0;">
                <a href="${manageLink}" style="display: inline-block; padding: 12px 24px; background-color: #f59e0b; color: #09090b; font-weight: bold; text-decoration: none; border-radius: 8px; font-size: 14px;">
                  View & Manage Appointment
                </a>
              </div>

              <p style="font-size: 14px; color: #d4d4d8;">
                If you have questions or need to make changes beforehand, you can use the button above or simply reply directly to this email.
              </p>
              <div style="margin-top: 28px; padding-top: 20px; border-top: 1px solid #27272a; font-size: 12px; color: #a1a1aa; text-align: center; line-height: 1.6;">
                <p style="margin: 0 0 4px 0; font-weight: bold; color: #f4f4f5; font-size: 13px;">${businessName}</p>
                <p style="margin: 0 0 4px 0;">📍 ${defaultAddress}</p>
                <p style="margin: 0; color: #71717a;">
                  ${branding.phone ? `Phone: ${branding.phoneFormatted || branding.phone} • ` : ''}
                  Email: <a href="mailto:${businessEmail}" style="color: #38bdf8; text-decoration: none;">${businessEmail}</a>
                </p>
              </div>
            </div>
          `,
          attachments: calendarAttachment ? [calendarAttachment] : []
        };

        await transporter.sendMail(clientMailOptions);
        clientEmailSent = true;
      } catch (emailErr) {
        console.error('Failed to send booking notification emails:', emailErr);
      }
    }

    return res.status(200).json({
      success: true,
      bookingId,
      ownerEmailSent,
      clientEmailSent,
      message: 'Booking request submitted successfully'
    });

  } catch (err: any) {
    console.error('Booking request error:', err);
    return res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
}
