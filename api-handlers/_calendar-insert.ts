import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';
import { getAdminDb } from './utils/firebaseAdmin.js';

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
    console.error("Failed to load service account credentials:", e);
  }
  return null;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const db = getAdminDb();
    const serviceAccount = getServiceAccount();
    const { booking } = req.body;
    if (!booking || !booking.email) {
      return res.status(400).json({ error: "Missing booking data" });
    }

    // Get settings
    const settingsDoc = await db.collection('settings').doc('availability').get();
    const availability = settingsDoc.data() || {};
    let googleCalendarId = availability.googleCalendarId;
    if (!googleCalendarId || typeof googleCalendarId !== 'string' || googleCalendarId.startsWith('http://') || googleCalendarId.startsWith('https://') || googleCalendarId.includes('/')) {
      googleCalendarId = process.env.VITE_CONTACT_EMAIL || process.env.EMAIL_USER || 'admin@seventy1.net';
    }

    if (!googleCalendarId) {
      return res.status(400).json({ error: "Google Calendar ID not configured in Settings." });
    }

    // Authenticate with Google
    const auth = new google.auth.GoogleAuth({
      // @ts-ignore
      credentials: serviceAccount,
      scopes: ['https://www.googleapis.com/auth/calendar.events'],
    });
    const calendar = google.calendar({ version: 'v3', auth });

    // Calculate start and end times in America/New_York
    const startTimeString = `${booking.date}T${booking.time}:00`;
    
    // To calculate end time properly, we can parse as Date. 
    // We'll just construct the Date in UTC to do math, then output the new time string.
    const [year, month, day] = booking.date.split('-').map(Number);
    const [hour, minute] = booking.time.split(':').map(Number);
    
    const bookingDuration = Number(booking.duration) || 60;
    const startObj = new Date(year, month - 1, day, hour, minute);
    const endObj = new Date(startObj.getTime() + bookingDuration * 60000);
    
    const endYear = endObj.getFullYear();
    const endMonth = String(endObj.getMonth() + 1).padStart(2, '0');
    const endDay = String(endObj.getDate()).padStart(2, '0');
    const endHour = String(endObj.getHours()).padStart(2, '0');
    const endMinute = String(endObj.getMinutes()).padStart(2, '0');
    
    const endTimeString = `${endYear}-${endMonth}-${endDay}T${endHour}:${endMinute}:00`;

    // Resolve meeting location
    const defaultAddress = '60 Franklin Street, East Orange, NJ 07017';
    const meetingLoc = booking.meetingLocation || (booking.meetingType === 'in_person' ? defaultAddress : booking.meetingType === 'phone' ? `Direct Phone Call (${booking.phone || 'Provided Number'})` : 'Live Video Call Room');

    // Create event
    const event = {
      summary: `Confirmed: ${booking.service} Appointment with ${booking.name}`,
      location: meetingLoc,
      description: `Customer: ${booking.name}\nEmail: ${booking.email}\nPhone: ${booking.phone || 'N/A'}\nFormat / Location: ${meetingLoc}\n\nNotes: ${booking.notes || 'None'}`,
      start: {
        dateTime: startTimeString,
        timeZone: 'America/New_York',
      },
      end: {
        dateTime: endTimeString,
        timeZone: 'America/New_York',
      },
      attendees: [
        { email: booking.email }
      ],
      reminders: {
        useDefault: true,
      },
    };

    const response = await calendar.events.insert({
      calendarId: googleCalendarId,
      requestBody: event,
      sendUpdates: 'all', // Sends the invite email automatically
    });

    return res.status(200).json({ success: true, eventLink: response.data.htmlLink });
  } catch (error: any) {
    console.error('Google Calendar Insert Error:', error);
    return res.status(500).json({ error: error.message || 'Failed to insert into Google Calendar' });
  }
}
