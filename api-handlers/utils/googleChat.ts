import { google } from 'googleapis';
import path from 'path';
import fs from 'fs';

import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

let serviceAccount: any = null;
try {
  const serviceAccountPath = path.join(process.cwd(), 'api', 'firebase-service-account.json');
  if (fs.existsSync(serviceAccountPath)) {
    serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
  }
} catch (e) {
  console.error("Failed to load service account credentials for Google Chat:", e);
}

// Initialize Firebase Admin (only once, safely)
if (serviceAccount && getApps().length === 0) {
  try {
    initializeApp({ credential: cert(serviceAccount) });
  } catch (initErr) {
    console.warn("Firebase Admin initialization notice for Google Chat:", initErr);
  }
}

export async function getNotificationSettings() {
  try {
    if (getApps().length === 0) return null;
    const db = getFirestore();
    const docSnap = await db.collection('settings').doc('notifications').get().catch(() => null);
    if (docSnap && docSnap.exists) {
      return docSnap.data();
    }
  } catch (err) {
    console.warn("Failed to fetch notification settings:", err);
  }
  return null;
}

export async function testGoogleChatWebhook(webhookUrl: string) {
  if (!webhookUrl || !webhookUrl.startsWith('https://chat.googleapis.com/')) {
    throw new Error('Invalid Google Chat webhook URL. Must start with https://chat.googleapis.com/');
  }
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ text: '🔔 *Google Chat Connected!* Test notification from 71 AI Operations & Workflows.' }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Chat webhook returned HTTP ${res.status}: ${errText}`);
  }
  return true;
}

export async function sendGoogleChatMessage(messageText: string, customWebhookUrl?: string) {
  // 1. Direct Webhook URL (env or Firestore settings)
  let webhookUrl = customWebhookUrl || process.env.GOOGLE_CHAT_WEBHOOK_URL;
  if (!webhookUrl) {
    try {
      const db = getFirestore();
      const [aiSnap, notifSnap] = await Promise.all([
        db.collection('settings').doc('ai_automation').get().catch(() => null),
        db.collection('settings').doc('notifications').get().catch(() => null)
      ]);
      webhookUrl = aiSnap?.data()?.googleChatWebhookUrl || notifSnap?.data()?.googleChatWebhookUrl;
    } catch (e) {}
  }

  if (webhookUrl && webhookUrl.startsWith('https://chat.googleapis.com/')) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify({ text: messageText }),
      });
      if (res.ok) {
        return true;
      }
      console.warn(`[Google Chat Webhook] Status: ${res.status}`);
    } catch (whErr) {
      console.error("[Google Chat Webhook] Error:", whErr);
    }
  }

  // 2. Service Account / Google Chat API Bot Fallback
  if (!serviceAccount) {
    console.log("[Google Chat] Skipped: Service account or GOOGLE_CHAT_WEBHOOK_URL not configured.");
    return false;
  }

  try {
    const auth = new google.auth.GoogleAuth({
      credentials: serviceAccount,
      scopes: ['https://www.googleapis.com/auth/chat.bot'],
    });
    const chat = google.chat('v1');
    
    const authClient = await auth.getClient();
    const spacesResponse = await chat.spaces.list({ auth: authClient as any });
    const spaces = spacesResponse.data.spaces;
    
    if (spaces && spaces.length > 0) {
      for (const space of spaces) {
        try {
          await chat.spaces.messages.create({
            parent: space.name!,
            auth: authClient as any,
            requestBody: {
              text: messageText
            }
          });
        } catch (err) {
          console.error(`Failed to send message to space ${space.name}:`, err);
        }
      }
      return true;
    } else {
      console.log("[Google Chat] No spaces found.");
      return false;
    }
  } catch (chatError) {
    console.error("Google Chat error:", chatError);
    return false;
  }
}
