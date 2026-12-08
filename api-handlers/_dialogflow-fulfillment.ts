import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import Stripe from 'stripe';
import nodemailer from 'nodemailer';
import { getAdminDb } from './utils/firebaseAdmin.js';
import { sendSmsMessage } from './utils/smsHelper.js';
import { getBackendBranding } from './utils/brandingHelper.js';
import { callAI } from './utils/aiCaller.js';
import { sendGoogleChatMessage } from './utils/googleChat.js';
import { resolveDynamicBusinessProfile, getDynamicComprehensiveBusinessKnowledge } from './utils/knowledgeBase.js';
import { getBaseUrl } from './utils/urlHelper.js';

const stripe = new Stripe((process.env.STRIPE_SECRET_KEY || 'sk_test_missing') as string, {
  apiVersion: '2024-12-18.acacia' as any,
});

// In-memory conversational state memory across phone call turns
const callMemory = new Map<string, Array<{ role: string; text: string; time: number }>>();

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
    console.error("Failed to load service account credentials in _dialogflow-fulfillment:", e);
  }
  return null;
}

export interface VoiceBookingParams {
  clientName?: string;
  clientPhone?: string;
  clientEmail?: string;
  service?: string;
  date?: string;
  time?: string;
  notes?: string;
  businessName: string;
  businessAddress: string;
  db: any;
  originUrl?: string;
}

/**
 * Executes a full platform booking from a voice telephone interaction:
 * 1. Writes to Firestore collection `bookings` with status 'confirmed'
 * 2. Auto-inserts Google Calendar event if Google Service Account is configured
 * 3. Updates or creates client profile in `pos_customers` CRM
 * 4. Dispatches SMS confirmation directly to caller's mobile phone
 * 5. Dispatches real-time Google Chat alert to staff
 * 6. Dispatches admin email confirmation
 */
/**
 * Formats a phone number for Text-to-Speech so the voice synthesizer speaks
 * each digit individually with clean pauses, instead of reading it as a single
 * number in the millions or billions (e.g. "9 7 1, 7 7 1, 1 7 1 0").
 */
export function formatPhoneForSpeech(phone: string): string {
  if (!phone) return 'your phone';
  const digits = String(phone).replace(/\D/g, '');
  const clean = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (clean.length === 10) {
    return `${clean.slice(0, 3).split('').join(' ')}, ${clean.slice(3, 6).split('').join(' ')}, ${clean.slice(6).split('').join(' ')}`;
  }
  return clean.split('').join(' ');
}

export function normalizeBookingDate(rawDate?: string): string {
  if (!rawDate) {
    return new Date(Date.now() + 86400000).toISOString().split('T')[0];
  }
  const str = String(rawDate).trim().toLowerCase();
  const now = new Date();
  
  if (str === 'today') {
    return now.toISOString().split('T')[0];
  }
  if (str === 'tomorrow') {
    const tmrw = new Date(now.getTime() + 86400000);
    return tmrw.toISOString().split('T')[0];
  }
  
  // If it matches YYYY-MM-DD already
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  // Handle day names (e.g. "friday", "this friday", "next monday")
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const dayIndex = dayNames.findIndex(d => str.includes(d));
  if (dayIndex !== -1) {
    const currentDay = now.getDay();
    let daysToAdd = (dayIndex - currentDay + 7) % 7;
    if (daysToAdd === 0) daysToAdd = 7; // next week if same day
    const target = new Date(now.getTime() + daysToAdd * 86400000);
    return target.toISOString().split('T')[0];
  }

  // Try standard Date parse
  const parsed = new Date(rawDate);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }

  // Fallback: tomorrow
  return new Date(now.getTime() + 86400000).toISOString().split('T')[0];
}

export function normalizeBookingTime(rawTime?: string): string {
  if (!rawTime) return '13:00';
  let str = String(rawTime).trim().toLowerCase();
  
  // If already HH:MM format like "14:00"
  if (/^\d{1,2}:\d{2}$/.test(str)) {
    const [h, m] = str.split(':');
    return `${h.padStart(2, '0')}:${m}`;
  }

  // If "1:00 pm" or "1pm" or "1:00pm"
  const m = str.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (m) {
    let hour = parseInt(m[1], 10);
    const minute = m[2] ? m[2] : '00';
    const ampm = m[3]?.toLowerCase();
    if (ampm === 'pm' && hour < 12) hour += 12;
    if (ampm === 'am' && hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${minute}`;
  }

  return '13:00';
}

export async function executeVoiceBooking(params: VoiceBookingParams): Promise<string> {
  const {
    clientName = 'Valued Client',
    clientPhone = '',
    clientEmail,
    service = 'Studio Recording / Consultation',
    date = 'Upcoming',
    time = 'TBD',
    notes = 'Booked live via Conversational Voice AI',
    businessName,
    businessAddress,
    db,
    originUrl = 'https://seventy1.net'
  } = params;

  if (!db) {
    console.warn('[executeVoiceBooking] No Firestore database instance provided');
    return `voice_booking_${Date.now()}`;
  }

  try {
    const bookingRef = db.collection('bookings').doc();
    const bookingId = bookingRef.id;
    const now = new Date().toISOString();
    const phoneClean = (clientPhone || '').trim();
    const phoneDigits = phoneClean.replace(/\D/g, '');
    const emailToUse = clientEmail || (phoneDigits ? `caller_${phoneDigits}@voice.bcos` : `voice_client_${Date.now()}@voice.bcos`);
    const bookingToken = crypto.randomUUID();
    const resolvedDate = normalizeBookingDate(date);
    const resolvedTime = normalizeBookingTime(time);

    const bookingDocData: any = {
      id: bookingId,
      name: clientName,
      phone: phoneClean,
      email: emailToUse,
      service,
      services: [service],
      date: resolvedDate,
      time: resolvedTime,
      notes,
      smsOptIn: true,
      price: 0,
      paidAmount: 0,
      paymentStatus: 'free',
      status: 'confirmed',
      confirmedAt: now,
      bookedByAdmin: false,
      meetingType: 'in_person',
      locationChoice: 'store',
      meetingLocation: businessAddress,
      meetingRoomId: bookingId,
      meetingUrl: `${originUrl}/call/${bookingId}`,
      source: 'conversational_agents_voice',
      createdAt: now,
      timestamp: now,
      locationId: 'main_store',
      token: bookingToken,
      calendarUid: `${Date.now()}_${Math.random().toString(36).substring(7)}@seventy1.net`
    };

    await bookingRef.set(bookingDocData);
    console.log(`[executeVoiceBooking] Successfully created booking ${bookingId} for ${clientName}`);

    // Optional Google Calendar auto-insert
    try {
      const serviceAccount = getServiceAccount();
      if (serviceAccount && date.includes('-') && time.includes(':')) {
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

          const startTimeString = `${date}T${time}:00`;
          const [y, m, d] = date.split('-').map(Number);
          const [h, min] = time.split(':').map(Number);
          const startObj = new Date(y, m - 1, d, h, min);
          const endObj = new Date(startObj.getTime() + 60 * 60000);
          const endTimeString = `${endObj.getFullYear()}-${String(endObj.getMonth() + 1).padStart(2, '0')}-${String(endObj.getDate()).padStart(2, '0')}T${String(endObj.getHours()).padStart(2, '0')}:${String(endObj.getMinutes()).padStart(2, '0')}:00`;

          const calEvent = {
            summary: `Confirmed Voice Booking: ${service} with ${clientName}`,
            location: businessAddress,
            description: `Booked via Conversational Voice AI Receptionist.\nCustomer: ${clientName}\nPhone: ${phoneClean || 'N/A'}\nService: ${service}\nNotes: ${notes}`,
            start: { dateTime: startTimeString, timeZone: 'America/New_York' },
            end: { dateTime: endTimeString, timeZone: 'America/New_York' },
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
      console.warn('[executeVoiceBooking] Google Calendar auto-insert note:', gcalErr);
    }

    // Update CRM Client Record in pos_customers
    try {
      const customerDocId = emailToUse;
      const customerRef = db.collection('pos_customers').doc(customerDocId);
      const existingCustomer = await customerRef.get();
      const existingData = existingCustomer.exists ? existingCustomer.data() : {};

      await customerRef.set({
        firstName: clientName.split(' ')[0] || clientName,
        lastName: clientName.split(' ').slice(1).join(' ') || '',
        email: emailToUse,
        phone: phoneClean || existingData?.phone || '',
        lastBookingDate: date,
        leadType: 'voice_booking',
        source: 'telephony_voice_ai',
        updatedAt: new Date(),
        isLead: true,
        customRequest: notes || service,
        services: [service],
        tags: Array.from(new Set([...(existingData?.tags || []), 'Voice Booking', service]))
      }, { merge: true });
    } catch (crmErr) {
      console.warn('[executeVoiceBooking] CRM customer update warning:', crmErr);
    }

    // Dispatch SMS Confirmation to caller's mobile phone
    if (phoneClean && phoneDigits.length >= 10) {
      try {
        const smsMessage = `Confirmation from ${businessName}: Your booking for ${service} on ${date} at ${time} is confirmed! Location: ${businessAddress}. Call or text back if you need any adjustments.`;
        await sendSmsMessage(phoneClean, smsMessage);
        console.log(`[executeVoiceBooking] SMS delivered to ${phoneClean}`);
      } catch (smsErr) {
        console.warn('[executeVoiceBooking] SMS dispatch error:', smsErr);
      }
    }

    // Dispatch Real-time Google Chat alert to staff
    try {
      const gChatMessage = `🎙️ *New Voice Booking Created!* (Phone AI)\n*Client:* ${clientName}\n*Phone:* ${phoneClean || 'Caller ID unavailable'}\n*Service:* ${service}\n*Date & Time:* ${date} at ${time}\n*Location:* ${businessAddress}\n*Status:* Confirmed (Platform)`;
      await sendGoogleChatMessage(gChatMessage);
    } catch (gChatErr) {
      console.warn('[executeVoiceBooking] Google Chat alert note:', gChatErr);
    }

    // Dispatch Admin Email Notification
    try {
      await sendAdminEmail(
        `🎙️ New Voice Booking: ${clientName} - ${service} (${date} at ${time})`,
        `A caller just booked an appointment through your Conversational Voice AI receptionist!\n\n` +
        `Client: ${clientName}\n` +
        `Phone: ${phoneClean || 'N/A'}\n` +
        `Service: ${service}\n` +
        `Date & Time: ${date} at ${time}\n` +
        `Location: ${businessAddress}\n` +
        `Status: Confirmed\n\n` +
        `Booking ID: ${bookingId}\n` +
        `Timestamp: ${new Date().toLocaleString()}`
      );
    } catch (mailErr) {
      console.warn('[executeVoiceBooking] Admin email dispatch note:', mailErr);
    }

    return bookingId;
  } catch (err) {
    console.error('[executeVoiceBooking] Error creating voice booking:', err);
    throw err;
  }
}

export default async function handler(req: any, res: any) {
  const queryParams = req.query || {};
  const hasActionInQuery = queryParams.action || queryParams.service || queryParams.client_name || queryParams.date;

  // Dialogflow verification / probe support
  if (req.method === 'GET' && !hasActionInQuery) {
    return res.status(200).json({
      status: 'active',
      service: 'BCOS Sovereign Voice AI Fulfillment Engine',
      supportedIntents: ['Default Welcome Intent', 'Default Fallback Intent', 'TelephonyVerificationCode', 'createVoiceBooking', 'queryReceptionist'],
      timestamp: new Date().toISOString()
    });
  }

  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) {}
    }
    body = { ...(req.query || {}), ...(body || {}) };

    const queryResult = body?.queryResult || {};
    const queryText = (
      body?.text ||
      queryResult?.queryText ||
      body?.transcript ||
      body?.messages?.[0]?.text?.text?.[0] ||
      ''
    ).trim();

    const intent = (
      body?.fulfillmentInfo?.tag ||
      body?.intentInfo?.displayName ||
      queryResult?.intent?.displayName ||
      queryResult?.action ||
      ''
    ).trim();

    // Extract caller ID if coming from Dialogflow Phone Gateway (telephony ES or CX)
    const originalRequest = body?.originalDetectIntentRequest || {};
    const telephonyPayload =
      originalRequest?.payload?.telephony ||
      body?.payload?.telephony ||
      body?.sessionInfo?.parameters?.telephony ||
      {};
    const callerId =
      telephonyPayload?.caller_id ||
      telephonyPayload?.callerId ||
      body?.sessionInfo?.parameters?.['$session.params.caller_id'] ||
      '';
    const sessionId = (body?.sessionInfo?.session || body?.session || callerId || 'call').split('/').pop() || 'call';

    let db: any = null;
    try {
      db = getAdminDb();
    } catch (e) {}

    let profile: any = {};
    try {
      profile = await resolveDynamicBusinessProfile(db, req);
    } catch (e) {
      profile = await getBackendBranding(db);
    }

    const businessName = profile.name || profile.businessName || 'Our Business';
    const businessPhone = profile.smsPhoneFormatted || profile.phoneFormatted || profile.phone || '(971) 771-1710';
    const businessAddress = profile.address || '60 Franklin Street, East Orange, NJ 07017';
    const websiteUrl = profile.websiteUrl || getBaseUrl(req) || 'https://seventy1.net';
    const founderName = profile.founderName || 'the founder';
    const liveKnowledge = getDynamicComprehensiveBusinessKnowledge(profile);

    let replyText = '';

    // Parameters passed either at top-level (OpenAPI tool call) or inside sessionInfo / queryResult
    const params = body?.parameters || body?.sessionInfo?.parameters || queryResult?.parameters || body || {};

function resolveSafeTransferTarget(desiredTarget?: string, businessPhone?: string): string | null {
  const target = desiredTarget || process.env.FORWARDING_PHONE || '';
  const cleanTarget = target.replace(/\D/g, '');
  const cleanBiz = (businessPhone || '').replace(/\D/g, '');
  if (!cleanTarget || cleanTarget === cleanBiz || cleanTarget.endsWith('9717711710')) {
    return null; // Cannot transfer to the same line that received the call
  }
  return cleanTarget.length === 10 ? `+1${cleanTarget}` : (cleanTarget.startsWith('1') && cleanTarget.length === 11 ? `+${cleanTarget}` : `+${cleanTarget}`);
}

    // ─────────────────────────────────────────────────────────────────────────
    // 0. DIRECT OPENAPI / DIALOGFLOW CX TRANSFER & BOOKING TOOL EXECUTION
    // ─────────────────────────────────────────────────────────────────────────
    const isExplicitTransferCall =
      body?.action === 'transfer' ||
      params?.action === 'transfer' ||
      body?.operation === 'transferCall' ||
      body?.operationId === 'transferCall' ||
      body?.fulfillmentInfo?.tag === 'transferCall';

    if (isExplicitTransferCall) {
      const rawTarget = params?.transfer_to || body?.transfer_to || (profile as any)?.forwardingPhone || process.env.FORWARDING_PHONE;
      const safeTarget = resolveSafeTransferTarget(rawTarget, businessPhone);
      if (!safeTarget) {
        return sendDialogflowResponse(res, `I would be happy to connect you with ${founderName}! What is the best mobile phone number to reach you on so we can connect?`, sessionId, queryText);
      }
      const transferSpeech = params?.message || body?.message || `I am connecting you with ${founderName} right away. Please hold while I transfer your call.`;
      console.log(`[Telephony Transfer] Explicit transfer tool executed to safe target: ${safeTarget}`);
      return sendDialogflowTransfer(res, transferSpeech, safeTarget, sessionId, queryText);
    }

    const isExplicitBookingCall =
      body?.action === 'book' ||
      body?.operation === 'createBooking' ||
      body?.operationId === 'createVoiceBooking' ||
      body?.fulfillmentInfo?.tag === 'createVoiceBooking' ||
      params?.action === 'book' ||
      Boolean((params?.date || body?.date) && (params?.time || body?.time)) ||
      Boolean((params?.client_name || body?.client_name || params?.name || body?.name) && (params?.date || body?.date));

    if (isExplicitBookingCall && db) {
      let clientName = params?.client_name || params?.name || body?.client_name || body?.name || 'Valued Client';
      if (clientName === 'Your Name' || clientName.toLowerCase() === 'your name' || clientName === 'Caller') {
        clientName = 'Valued Client';
      }
      let clientPhone = params?.client_phone || params?.phone || body?.client_phone || body?.phone || callerId || '';
      if (clientPhone === '123-456-7890' || clientPhone === '1234567890') {
        clientPhone = callerId || '';
      }
      const clientEmail = params?.client_email || params?.email || body?.client_email || body?.email;
      const service = params?.service || body?.service || 'Studio Recording / Consultation';
      const date = params?.date || body?.date || 'Upcoming';
      const time = params?.time || body?.time || 'TBD';
      const notes = params?.notes || body?.notes || 'Booked live via Conversational Voice AI';

      const bookingId = await executeVoiceBooking({
        clientName,
        clientPhone,
        clientEmail,
        service,
        date,
        time,
        notes,
        businessName,
        businessAddress,
        db,
        originUrl: websiteUrl
      });

      const spokenPhoneTarget = clientPhone && clientPhone.replace(/\D/g, '').length >= 10
        ? formatPhoneForSpeech(clientPhone)
        : 'your phone';

      const reply = `You are all booked for ${service} on ${date} at ${time}! A confirmation text has been sent to ${spokenPhoneTarget}. Can I help you with anything else today?`;
      return sendDialogflowResponse(res, reply, sessionId, `Booked ${service} for ${date} at ${time}`, {
        bookingId,
        status: 'confirmed',
        service,
        date,
        time,
        client_phone: clientPhone
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 1. AUTOMATED TELEPHONY VERIFICATION (e.g. Google Voice linking call)
    // ─────────────────────────────────────────────────────────────────────────
    const qLower = (queryText || '').toLowerCase();
    const isVerificationCall =
      intent.toLowerCase().includes('verification') ||
      qLower.includes('verification code') ||
      qLower.includes('verify this number') ||
      qLower.includes('to verify') ||
      qLower.includes('code is') ||
      qLower.includes('your code') ||
      qLower.includes('google voice') ||
      qLower.includes('enter the code') ||
      qLower.includes('two digit code') ||
      qLower.includes('verification pin');

    if (isVerificationCall) {
      const numbersFound = queryText.match(/\d+/g)?.join(' ') || queryText;
      console.log(`[Telephony Verification] Detected code query: "${queryText}" (Extracted: ${numbersFound})`);

      // 1. Guaranteed Email dispatch to admin
      try {
        await sendAdminEmail(
          `🔐 URGENT: Google Voice Verification Code Received: ${numbersFound}`,
          `An automated Google Voice / telephony verification call was received!\n\n` +
          `Transcribed Speech: "${queryText}"\n` +
          `Detected Code / Digits: ${numbersFound}\n` +
          `Caller ID: ${callerId || 'Telephony Gateway'}\n` +
          `Time: ${new Date().toLocaleString()}\n\n` +
          `👉 Enter this code in your Google Voice settings to link your phone number!`
        );
      } catch (mailErr) {
        console.error("[Telephony Verification] Email send error:", mailErr);
      }

      // 2. Alert Google Chat Webhook
      try {
        await sendGoogleChatMessage(
          `*🔐 TELEPHONY VERIFICATION CODE DETECTED!*\n` +
          `*Heard Speech:* "${queryText}"\n` +
          `*Extracted Digits:* \`${numbersFound}\`\n` +
          `*Time:* ${new Date().toLocaleTimeString()}\n` +
          `_Use this code in Google Voice to verify the linked forwarding number!_`
        );
      } catch (e) {}

      // 3. Dispatch SMS alert directly to the business phone
      if (businessPhone) {
        try {
          await sendSmsMessage(
            businessPhone,
            `🔐 Google Voice Code Detected: "${queryText}" (Code: ${numbersFound}). Enter this now!`
          );
        } catch (smsErr) {
          console.warn("[Telephony Verification] SMS alert error:", smsErr);
        }
      }

      // 4. Save to Firestore notifications for the dashboard
      if (db) {
        try {
          await db.collection('notifications').add({
            type: 'telephony_verification_code',
            query: queryText,
            digits: numbersFound,
            timestamp: new Date().toISOString(),
            status: 'unread'
          });
        } catch (e) {}
      }

      return sendDialogflowResponse(res, "Verification code acknowledged.", sessionId, queryText);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 2. WELCOME GREETING
    // ─────────────────────────────────────────────────────────────────────────
    if (
      intent.toLowerCase().includes('welcome') ||
      intent === 'Default Welcome Intent' ||
      !queryText ||
      queryText.toLowerCase() === 'hello' ||
      queryText.toLowerCase() === 'hi'
    ) {
      replyText = `Hello, and thank you for calling ${businessName}! How can I help you today?`;
      return sendDialogflowResponse(res, replyText, sessionId, queryText || 'Hello');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 3. TELEPHONY NO INPUT (CALLER PAUSE / SILENCE)
    // ─────────────────────────────────────────────────────────────────────────
    if (
      intent === 'TelephonyNoInput' ||
      intent.toLowerCase().includes('no_input') ||
      queryResult?.action === 'telephony.no_input'
    ) {
      replyText = `I'm still here whenever you are ready. Feel free to ask any questions or let me know how I can help.`;
      return sendDialogflowResponse(res, replyText, sessionId, queryText || '(silence)');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 4. MASTER SOVEREIGN VOICE AI (GEMINI / OLLAMA FROM FIRESTORE SETTINGS)
    // ─────────────────────────────────────────────────────────────────────────
    let aiConfig: any = {
      provider: 'gemini',
      apiKey: process.env.GEMINI_API_KEY || 'AIzaSyBy2skTX18z_NXhB_5irE9T6LRPZCw1om4',
      model: 'gemini-1.5-flash',
      maxTokens: 140,
      temperature: 0.7
    };

    if (db) {
      try {
        const aiSnap = await db.collection('settings').doc('ai_automation').get();
        if (aiSnap.exists) {
          const aiData = aiSnap.data();
          if (aiData.provider === 'gemini' && (aiData.geminiApiKey || process.env.GEMINI_API_KEY)) {
            aiConfig = {
              provider: 'gemini',
              apiKey: aiData.geminiApiKey || process.env.GEMINI_API_KEY || 'AIzaSyBy2skTX18z_NXhB_5irE9T6LRPZCw1om4',
              model: aiData.model || 'gemini-1.5-flash',
              maxTokens: 140,
              temperature: 0.7
            };
          } else if (aiData.provider === 'ollama' && aiData.endpoint && !aiData.endpoint.includes('tail9c5e15')) {
            aiConfig = {
              provider: 'ollama',
              endpoint: aiData.endpoint,
              model: aiData.model || 'qwen2.5:3b',
              maxTokens: 140,
              temperature: 0.5
            };
          }
        }
      } catch (e) {}
    }

    if (queryText) {
      try {
        let hist: Array<{ role: string; text: string; time: number }> = [];
        if (db && sessionId) {
          try {
            const sessDoc = await db.collection('phone_sessions').doc(sessionId).get();
            if (sessDoc.exists) {
              hist = sessDoc.data()?.history || [];
            }
          } catch (e) {}
        }
        if (hist.length === 0) {
          hist = callMemory.get(sessionId) || [];
        }
        const recentConversation = hist.map(h => `${h.role}: "${h.text}"`).join('\n');

        const systemPrompt = `You are the professional voice telephone receptionist for ${businessName}.
Website: ${websiteUrl}
Founder/Owner: ${founderName}
Phone: ${businessPhone}
Address: ${businessAddress}

Live Comprehensive Business Knowledge:
${liveKnowledge}

RULES FOR TELEPHONE RESPONSES:
1. Speak naturally, warmly, and concisely in 1 to 2 spoken sentences (under 30 words). Never output markdown, asterisks, URLs, bullet points, or emojis in spoken replies.
2. CALL TRANSFERS: Speech-to-text often transcribes "${founderName}" as similar sounding names (like "John Loop", "John Luke", "John", "Jean"). If the caller asks to speak with ${founderName} (or John Loop/owner/human/operator) or asks to be transferred/forwarded/connected, reply: "I will connect you with ${founderName} right away. Please hold." and append [TRANSFER].
3. BOOKINGS & APPOINTMENTS (MANDATORY PHONE NUMBER):
   - When a caller asks to book studio time, recording, or a consultation, determine their desired service, date, and time.
   - If the caller has not provided their mobile phone number yet, ask: "May I have your name and the best 10-digit mobile number to text your confirmation to?"
   - Once (and ONLY once) you have the service, date, time, name, and 10-digit mobile phone number, confirm warmly: "You are all set for [service] on [date] at [time]! A confirmation text has been sent to [phone]." AND append: [ACTION:BOOK service="..." date="..." time="..." name="..." phone="..."]
   - NEVER confirm a booking or emit [ACTION:BOOK] without the caller's mobile phone number!
4. SERVICES, PRICING, & BUSINESS INFO:
   - Answer accurately and authoritatively using the Live Comprehensive Business Knowledge above.
5. If caller says goodbye or thank you or nothing, reply politely wishing them a great day.
6. Do NOT include [TRANSFER] unless the caller asked to speak with someone or be transferred.`;

        const userPrompt = recentConversation ? `Previous conversation:\n${recentConversation}\n\nCaller: "${queryText}"` : queryText;

        let aiResponse: any = null;
        try {
          const aiPromise = callAI(aiConfig, userPrompt, false, systemPrompt);
          const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Telephony AI timeout')), 3500));
          aiResponse = await Promise.race([aiPromise, timeoutPromise]);
        } catch (raceErr) {
          console.warn("[Voice AI] Upstream model response took >3500ms, using fast response.");
        }

        if (aiResponse && aiResponse.trim()) {
          const rawText = aiResponse.trim();
          let cleanText = rawText.replace(/\[(ACTION:)?[^\]]+\]/gi, '').replace(/^"|"$/g, '').trim();

          // Intercept spoken booking actions and write directly to database
          const bookActionMatch = rawText.match(/\[(ACTION:)?BOOK\s+([^\]]+)\]/i);
          if (bookActionMatch && db) {
            const attrString = bookActionMatch[2];
            const extractAttr = (key: string) => {
              const m = attrString.match(new RegExp(`${key}=["']([^"']+)["']`, 'i'));
              return m ? m[1] : '';
            };
            const bookedService = extractAttr('service') || 'Studio Recording / Consultation';
            const bookedDate = extractAttr('date') || 'Upcoming';
            const bookedTime = extractAttr('time') || 'TBD';
            const bookedName = extractAttr('name') || 'Valued Caller';
            const bookedPhone = extractAttr('phone') || callerId || '';

            try {
              await executeVoiceBooking({
                clientName: bookedName !== 'Caller' ? bookedName : 'Valued Caller',
                clientPhone: bookedPhone,
                service: bookedService,
                date: bookedDate,
                time: bookedTime,
                notes: `Spoken booking via telephone call: "${queryText}"`,
                businessName,
                businessAddress,
                db,
                originUrl: websiteUrl
              });
            } catch (bookErr) {
              console.error("[Voice AI Booking] Error executing spoken booking:", bookErr);
            }
          }

          const hasTransferTag = /\[(ACTION:)?TRANSFER\]/i.test(rawText);
          const explicitTransferRequest = /\b(transfer|forward|connect me|operator|speak with (a )?human|real person|talk to someone|john loop)\b/i.test(qLower) ||
            (founderName && qLower.includes(founderName.toLowerCase()));

          const wantsTransfer = hasTransferTag || explicitTransferRequest;

          if (wantsTransfer) {
            const rawTarget = (profile as any)?.forwardingPhone || process.env.FORWARDING_PHONE;
            const safeTarget = resolveSafeTransferTarget(rawTarget, businessPhone);
            if (!safeTarget) {
              return sendDialogflowResponse(res, `I would be happy to connect you with ${founderName}! What is your phone number so he can call you directly?`, sessionId, queryText);
            }
            const transferSpeech = cleanText.length > 5 ? cleanText : `Transferring your call to ${founderName} now. Please hold while I connect you.`;
            return sendDialogflowTransfer(res, transferSpeech, safeTarget, sessionId, queryText);
          }
          return sendDialogflowResponse(res, cleanText || `I'd be glad to help you with that!`, sessionId, queryText);
        }
      } catch (aiErr) {
        console.warn("Sovereign Voice AI error:", aiErr);
      }
    }

    // Default polite response if AI is unavailable
    replyText = `Thank you for calling ${businessName}. How can I assist you today?`;
    return sendDialogflowResponse(res, replyText, sessionId, queryText);

  } catch (error: any) {
    console.error("Dialogflow fulfillment error:", error);
    return sendDialogflowResponse(res, "I'm having a brief connection issue, but feel free to call back or visit our website. How else can I help?");
  }
}

// Helper to format responses for Dialogflow ES / CX / Conversational Agents / OpenAPI Tools
function sendDialogflowResponse(res: any, text: string, sessionId?: string, userText?: string, extraData?: any) {
  if (sessionId && userText) {
    const hist = callMemory.get(sessionId) || [];
    hist.push({ role: 'Caller', text: userText, time: Date.now() });
    hist.push({ role: 'AI Receptionist', text, time: Date.now() });
    const trimmed = hist.slice(-10);
    callMemory.set(sessionId, trimmed);
    try {
      const db = getAdminDb();
      if (db) {
        db.collection('phone_sessions').doc(sessionId).set({
          history: trimmed,
          updatedAt: new Date().toISOString()
        }, { merge: true }).catch(() => {});
      }
    } catch (e) {}
  }

  return res.status(200).json({
    status: 'success',
    message: text,
    ...extraData,
    // Dialogflow CX / Conversational Agents format:
    fulfillmentResponse: {
      messages: [
        {
          text: {
            text: [text]
          }
        }
      ],
      mergeBehavior: 'REPLACE'
    },
    fulfillment_response: {
      messages: [
        {
          text: {
            text: [text]
          }
        }
      ],
      mergeBehavior: 'REPLACE'
    },
    // Dialogflow ES format:
    fulfillmentText: text,
    fulfillmentMessages: [
      {
        platform: 'TELEPHONY',
        telephonySynthesizeSpeech: {
          text
        }
      }
    ],
    source: 'bcos-core'
  });
}

// Helper to format call transfer responses for Dialogflow ES & CX Phone Gateway
function sendDialogflowTransfer(res: any, text: string, transferNumber: string, sessionId?: string, userText?: string) {
  if (sessionId && userText) {
    const hist = callMemory.get(sessionId) || [];
    hist.push({ role: 'Caller', text: userText, time: Date.now() });
    hist.push({ role: 'AI Receptionist', text: `${text} [Forwarding call to ${transferNumber}]`, time: Date.now() });
    const trimmed = hist.slice(-10);
    callMemory.set(sessionId, trimmed);
    try {
      const db = getAdminDb();
      if (db) {
        db.collection('phone_sessions').doc(sessionId).set({
          history: trimmed,
          updatedAt: new Date().toISOString()
        }, { merge: true }).catch(() => {});
      }
    } catch (e) {}
  }

  // Ensure transfer number is formatted in E.164 (e.g. +19717711710)
  let e164 = transferNumber.replace(/[^\d+]/g, '');
  if (!e164.startsWith('+')) {
    e164 = e164.length === 10 ? `+1${e164}` : (e164.length === 11 && e164.startsWith('1') ? `+${e164}` : `+1${e164}`);
  }

  return res.status(200).json({
    status: 'transfer',
    message: text,
    transferNumber: e164,
    // Dialogflow CX / Conversational Agents format:
    fulfillment_response: {
      messages: [
        {
          text: {
            text: [text]
          }
        },
        {
          telephonyTransferCall: {
            phoneNumber: e164
          }
        },
        {
          telephony_transfer_call: {
            phone_number: e164
          }
        }
      ]
    },
    fulfillmentResponse: {
      messages: [
        {
          text: {
            text: [text]
          }
        },
        {
          telephonyTransferCall: {
            phoneNumber: e164
          }
        },
        {
          telephony_transfer_call: {
            phone_number: e164
          }
        }
      ]
    },
    // Dialogflow ES format:
    fulfillmentText: text,
    fulfillmentMessages: [
      {
        platform: 'TELEPHONY',
        telephonySynthesizeSpeech: {
          text
        }
      },
      {
        platform: 'TELEPHONY',
        telephonyTransferCall: {
          phoneNumber: e164
        }
      }
    ],
    source: 'bcos-core'
  });
}

// Guaranteed admin email dispatcher with fallback credentials
async function sendAdminEmail(subject: string, text: string, html?: string, clientEmail?: string): Promise<boolean> {
  const emailUser = process.env.EMAIL_USER || process.env.SMTP_USER || 'admin@seventy1.net';
  const emailPass = process.env.EMAIL_PASS || process.env.SMTP_PASS || 'sdqm efen qndr azcf';
  const adminTarget = process.env.NOTIFICATION_EMAIL || emailUser || 'admin@seventy1.net';

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: emailUser, pass: emailPass }
    });

    const mailOptions: any = {
      from: `"Voice AI Telephony" <${emailUser}>`,
      to: adminTarget,
      subject,
      text,
      html: html || text.replace(/\n/g, '<br/>')
    };

    if (clientEmail) {
      mailOptions.cc = clientEmail;
    }

    const info = await transporter.sendMail(mailOptions);
    console.log("[sendAdminEmail] Email delivered successfully:", info.messageId);
    return true;
  } catch (err) {
    console.error("[sendAdminEmail] Error delivering email alert:", err);
    return false;
  }
}
