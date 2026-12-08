import nodemailer from 'nodemailer';
import * as ics from 'ics';
import { google } from 'googleapis';
import { getBackendBranding } from './utils/brandingHelper.js';

const calendarAuth = process.env.GOOGLE_CALENDAR_CLIENT_EMAIL && process.env.GOOGLE_CALENDAR_PRIVATE_KEY
  ? new google.auth.JWT({
      email: process.env.GOOGLE_CALENDAR_CLIENT_EMAIL,
      key: process.env.GOOGLE_CALENDAR_PRIVATE_KEY.replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/calendar', 'https://www.googleapis.com/auth/calendar.events']
    })
  : null;

const calendar = google.calendar({ version: 'v3', auth: calendarAuth as any });

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  try {
    const { booking } = req.body;
    if (!booking || !booking.email) return res.status(400).json({ error: "Missing booking data" });

    const branding = await getBackendBranding();
    const rawClientName = (booking.name || booking.clientName || booking.customerName || [booking.firstName, booking.lastName].filter(Boolean).join(' ') || '').toString().replace(/undefined/gi, '').trim();
    const clientName = rawClientName || 'Valued Client';
    const rawServiceName = (booking.service || (Array.isArray(booking.services) ? booking.services.filter(Boolean).join(', ') : '') || (typeof booking.services === 'string' ? booking.services : '') || booking.serviceName || booking.title || '').toString().replace(/undefined/gi, '').trim();
    const serviceName = rawServiceName || 'Consultation Session';
    const bookingDate = (booking.date || '').toString().replace(/undefined/gi, '').trim() || new Date().toISOString().split('T')[0];
    const bookingTime = (booking.time || '').toString().replace(/undefined/gi, '').trim() || '10:00 AM';

    const [year, month, day] = bookingDate.split('-').map(Number);
    const [hour, minute] = bookingTime.split(':').map(Number);

    const event: ics.EventAttributes = {
      title: `Canceled: ${serviceName} Appointment`,
      start: [!isNaN(year) ? year : new Date().getFullYear(), !isNaN(month) ? month : 1, !isNaN(day) ? day : 1, !isNaN(hour) ? hour : 10, !isNaN(minute) ? minute : 0],
      startOutputType: 'local',
      duration: { hours: 1 },
      status: 'CANCELLED',
      method: 'CANCEL',
      organizer: { name: branding.businessName || 'Admin', email: branding.email || process.env.EMAIL_USER || 'noreply@platform' },
      uid: booking.calendarUid || undefined,
      attendees: [
        { name: clientName, email: booking.email, rsvp: true, partstat: 'DECLINED', role: 'REQ-PARTICIPANT' }
      ]
    };

    const { error, value } = ics.createEvent(event);
    if (error) throw new Error(`Failed to generate calendar invite: ${error.message}`);

    const formattedIcs = value
      ? value
          .replace('BEGIN:VEVENT', 'X-WR-TIMEZONE:America/New_York\r\nBEGIN:VEVENT')
          .replace('DTSTART:', 'DTSTART;TZID=America/New_York:')
      : '';

    if (calendarAuth) {
      const calendarId = process.env.VITE_CONTACT_EMAIL || process.env.EMAIL_USER;
      if (!calendarId) throw new Error("Calendar email not configured in environment");
      try {
        if (booking.googleCalendarEventId) {
          await calendar.events.delete({ calendarId, eventId: booking.googleCalendarEventId });
          console.log("Deleted calendar event by ID.");
        } else {
          const startTime = new Date(`${booking.date}T${booking.time}:00-04:00`);
          const timeMin = new Date(startTime.getTime() - 1000 * 60).toISOString();
          const timeMax = new Date(startTime.getTime() + 1000 * 60).toISOString();
          
          const events = await calendar.events.list({
            calendarId,
            timeMin,
            timeMax,
            q: booking.name
          });
          
          if (events.data.items && events.data.items.length > 0) {
            await calendar.events.delete({ calendarId, eventId: events.data.items[0].id as string });
            console.log("Deleted calendar event via search fallback.");
          }
        }
      } catch (e: any) {
        console.error("Failed to delete from gcal", e.message);
      }
    }

    const ownerEmail = process.env.SMTP_USER || process.env.EMAIL_USER;
    if (!ownerEmail) throw new Error("Email configuration missing in environment");

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: ownerEmail,
        pass: process.env.SMTP_PASS || process.env.EMAIL_PASS
      }
    });

    const mailOptions = {
      from: `"${branding.businessName || 'Bookings'}" <${ownerEmail}>`,
      to: booking.email,
      cc: ownerEmail,
      subject: `Booking Canceled: ${serviceName}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px; background-color: #09090b; color: #f4f4f5;">
          <h2 style="color: #ef4444; margin-top: 0;">Appointment Canceled</h2>
          <p style="font-size: 15px; color: #e4e4e7;">Hi ${clientName},</p>
          <p style="font-size: 15px; color: #e4e4e7; line-height: 1.6;">Your appointment for <strong>${serviceName}</strong> on ${bookingDate} at ${bookingTime} has been canceled.</p>
          <p style="font-size: 14px; color: #a1a1aa;">The attached calendar invite will automatically update and remove the event from your calendar.</p>
          <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #27272a; font-size: 12px; color: #71717a; text-align: center;">
            ${branding.businessName || 'Business'}${branding.address?.full ? ` • ${branding.address.full}` : ''}
          </div>
        </div>
      `,
      attachments: [
        {
          filename: 'cancel.ics',
          content: formattedIcs,
          contentType: 'text/calendar'
        }
      ]
    };

    await transporter.sendMail(mailOptions);
    res.status(200).json({ success: true });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
}
