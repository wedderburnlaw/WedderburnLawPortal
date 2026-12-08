import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';
import { getAdminDb } from './utils/firebaseAdmin.js';

let serviceAccount: any = null;
try {
  const saPath = path.join(process.cwd(), 'api', 'firebase-service-account.json');
  if (fs.existsSync(saPath)) {
    serviceAccount = JSON.parse(fs.readFileSync(saPath, 'utf8'));
  }
} catch (e) {
  console.warn("Failed to load service account credentials:", e);
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { date } = req.body || {}; // YYYY-MM-DD
    if (!date) {
      return res.status(400).json({ error: "Missing date parameter (YYYY-MM-DD)" });
    }

    const db = getAdminDb();
    let availability: any = {
      sunday: { isOpen: false, open: '09:00', close: '17:00' },
      monday: { isOpen: true, open: '09:00', close: '17:00' },
      tuesday: { isOpen: true, open: '09:00', close: '17:00' },
      wednesday: { isOpen: true, open: '09:00', close: '17:00' },
      thursday: { isOpen: true, open: '09:00', close: '17:00' },
      friday: { isOpen: true, open: '09:00', close: '17:00' },
      saturday: { isOpen: false, open: '09:00', close: '17:00' },
      bookingDuration: 60,
    };

    const busySlots: { start: string; end: string }[] = [];

    if (db) {
      // 1. Fetch configured business availability from Firestore
      try {
        const settingsDoc = await db.collection('settings').doc('availability').get();
        if (settingsDoc.exists) {
          availability = { ...availability, ...settingsDoc.data() };
        }
      } catch (settingsErr) {
        console.warn("Could not fetch availability settings from Firestore:", settingsErr);
      }

      // 2. Fetch existing active bookings from Firestore collection 'bookings'
      try {
        const bookingsSnap = await db.collection('bookings')
          .where('date', '==', date)
          .get();

        bookingsSnap.forEach((doc: any) => {
          const bData = doc.data();
          if (bData.status !== 'cancelled' && bData.time) {
            const durationMins = bData.duration || availability.bookingDuration || 60;
            const slotStart = new Date(`${date}T${bData.time}:00`);
            if (!isNaN(slotStart.getTime())) {
              const slotEnd = new Date(slotStart.getTime() + durationMins * 60 * 1000);
              busySlots.push({
                start: slotStart.toISOString(),
                end: slotEnd.toISOString(),
              });
            }
          }
        });
      } catch (dbBookingsErr) {
        console.warn("Could not query Firestore bookings:", dbBookingsErr);
      }
    }

    // 3. Resolve list of valid calendar IDs to query
    const targetCalendarIds: string[] = [];
    const rawSetting = availability.googleCalendarId;

    if (rawSetting && typeof rawSetting === 'string') {
      const trimmed = rawSetting.trim();
      // If user pasted a URL, don't pass URL to Google Calendar API
      if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') && !trimmed.includes('/')) {
        targetCalendarIds.push(trimmed);
      }
    }

    // Always include the primary business/owner Google account if not already included
    const defaultEmail = process.env.VITE_CONTACT_EMAIL || process.env.EMAIL_USER || 'admin@seventy1.net';
    if (!targetCalendarIds.includes(defaultEmail)) {
      targetCalendarIds.push(defaultEmail);
    }

    // 4. Query Google Calendar Free/Busy across all target calendars
    if (targetCalendarIds.length > 0 && serviceAccount) {
      try {
        const auth = new google.auth.GoogleAuth({
          credentials: serviceAccount,
          scopes: [
            'https://www.googleapis.com/auth/calendar.readonly',
            'https://www.googleapis.com/auth/calendar.events.readonly'
          ],
        });
        const calendar = google.calendar({ version: 'v3', auth });

        // Build accurate America/New_York (EST/EDT) time boundary with buffer
        // This ensures events starting early morning or evening are never truncated by UTC shifts
        const dayStart = new Date(`${date}T00:00:00-05:00`);
        const dayEnd = new Date(`${date}T23:59:59-05:00`);
        const timeMin = new Date(dayStart.getTime() - 4 * 3600 * 1000); // 4h buffer
        const timeMax = new Date(dayEnd.getTime() + 4 * 3600 * 1000); // 4h buffer

        // Run Freebusy query
        const freebusyItems = targetCalendarIds.map(id => ({ id }));
        const response = await calendar.freebusy.query({
          requestBody: {
            timeMin: timeMin.toISOString(),
            timeMax: timeMax.toISOString(),
            timeZone: 'America/New_York',
            items: freebusyItems,
          },
        });

        const calendarsRes = response.data.calendars || {};
        for (const calId of targetCalendarIds) {
          const calData = calendarsRes[calId];
          const gBusy = calData?.busy || [];
          gBusy.forEach((slot: any) => {
            if (slot.start && slot.end) {
              busySlots.push({ start: slot.start, end: slot.end });
            }
          });
        }

        // Also fetch events list for primary calendar to catch all individual personal events
        for (const calId of targetCalendarIds) {
          try {
            const eventsRes = await calendar.events.list({
              calendarId: calId,
              timeMin: timeMin.toISOString(),
              timeMax: timeMax.toISOString(),
              singleEvents: true,
              orderBy: 'startTime'
            });

            const items = eventsRes.data.items || [];
            items.forEach((item: any) => {
              // Ignore cancelled events or events marked as free (transparent)
              if (item.status === 'cancelled') return;
              if (item.transparency === 'transparent') return;

              let startIso = item.start?.dateTime;
              let endIso = item.end?.dateTime;

              // All-day event (dates formatted YYYY-MM-DD)
              if (!startIso && item.start?.date) {
                startIso = `${item.start.date}T00:00:00-05:00`;
                endIso = `${item.end?.date || item.start.date}T23:59:59-05:00`;
              }

              if (startIso && endIso) {
                busySlots.push({ start: startIso, end: endIso });
              }
            });
          } catch (listErr: any) {
            // Non-fatal if a specific calendar list fails
            console.warn(`Events list warning for ${calId}:`, listErr.message);
          }
        }

      } catch (gErr: any) {
        console.warn("Google Calendar Freebusy query non-fatal warning:", gErr.message);
      }
    }

    // Deduplicate any overlapping identical slots
    const uniqueBusy: { start: string; end: string }[] = [];
    const seen = new Set<string>();

    for (const slot of busySlots) {
      const key = `${new Date(slot.start).getTime()}_${new Date(slot.end).getTime()}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueBusy.push(slot);
      }
    }

    return res.status(200).json({ busy: uniqueBusy, availability });
  } catch (error: any) {
    console.error("Availability resolution error:", error);
    return res.status(500).json({ error: error.message || "Failed to query calendar availability" });
  }
}
