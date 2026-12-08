import nodemailer from 'nodemailer';
import { sendGoogleChatMessage, getNotificationSettings } from './utils/googleChat.js';
import { sendSmsMessage } from './utils/smsHelper.js';
import { getAdminDb } from './utils/firebaseAdmin.js';
import { callAI, type AIConfig } from './utils/aiCaller.js';
import { resolveDynamicBusinessProfile, getDynamicLiveChatKnowledge } from './utils/knowledgeBase.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) {}
    }
    const { sessionId, message, isFirstMessage, contactName, contactInfo, pathname, currentUrl } = body || {};
    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;
    
    const dashboardUrl = process.env.DASHBOARD_URL || "https://www.seventy1.net/dashboard"; 
    const visitorName = contactName || 'Visitor';
    const visitorContact = contactInfo || 'N/A';

    // 1. Staff Notifications (Email + Google Chat / SMS) executed concurrently without blocking AI pipeline
    const staffNotificationsPromise = (async () => {
      const tasks: Promise<any>[] = [];

      // Email Notification to Staff
      if (emailUser && emailPass) {
        const targetEmail = process.env.NOTIFICATION_EMAIL || emailUser;
        const transporter = nodemailer.createTransport({
          service: "gmail",
          auth: { user: emailUser, pass: emailPass },
        });
        tasks.push(
          transporter.sendMail({
            from: `"${process.env.SITE_DOMAIN || "Website Chat"}" <${emailUser}>`,
            to: targetEmail,
            subject: isFirstMessage ? `New Live Chat Started by ${visitorName}!` : `New Message from ${visitorName}`,
            text: `A visitor sent a message:\n\nName: ${visitorName}\nContact: ${visitorContact}\n\nMessage:\n"${message}"\n\nLog in to your dashboard to reply: ${dashboardUrl}`
          }).catch(emailErr => {
            console.error(`[EMAIL] FAILED to send to ${targetEmail}:`, emailErr);
          })
        );
      }

      // Google Chat & SMS Staff Notification
      tasks.push((async () => {
        try {
          const settings = await getNotificationSettings();
          if (settings) {
            if (settings.chatsChat !== false) {
              await sendGoogleChatMessage(`*${isFirstMessage ? "New Website Chat Started!" : "New Website Chat Message"}*\n*From:* ${visitorName}\n*Contact:* ${visitorContact}\n*Message:* "${message}"\n\n_Reply here:_ ${dashboardUrl}`);
            }
            if (settings.chatsSms === true && settings.adminPhone) {
              await sendSmsMessage(settings.adminPhone, `New Live Chat from ${visitorName}: "${message.substring(0, 100)}..."`);
            }
          }
        } catch (error: any) {
          console.error("Failed to send staff notifications for chat:", error);
        }
      })());

      await Promise.allSettled(tasks);
    })();

    // 2. AI Live Chat Auto-Responder (When Enabled in Settings)
    const aiChatPromise = (async () => {
      let aiResponded = false;
      let aiReplyText = '';
      if (!sessionId) return { aiResponded, reply: null };

      try {
        const db = getAdminDb();
        if (!db) return { aiResponded, reply: null };

        const aiSnap = await db.collection('settings').doc('ai_automation').get().catch(() => null);
        const aiSettings = aiSnap?.exists ? aiSnap.data() : null;

        if (aiSettings?.enableAiLiveChat !== true) {
          return { aiResponded, reply: null };
        }

        // Check if session is assigned to a human or closed
        const sessionSnap = await db.collection('activeSessions').doc(sessionId).get().catch(() => null);
        const sessionData = sessionSnap?.exists ? sessionSnap.data() : null;

        const isAssignedToHuman = Boolean(sessionData?.assignedTo || sessionData?.isAssigned);
        const isClosed = sessionData?.status === 'closed';

        if (isAssignedToHuman || isClosed) {
          return { aiResponded, reply: null };
        }

        // Fetch recent conversation history (last 6 messages is plenty for fast live chat)
        const msgsSnap = await db.collection('chats').doc(sessionId).collection('messages')
          .orderBy('createdAt', 'desc')
          .limit(6)
          .get();

        // Check if the most recent message in the thread is already from admin/AI to avoid race duplication
        const recentDocs = msgsSnap.docs;
        const latestMsg = recentDocs.length > 0 ? recentDocs[0].data() : null;
        const alreadyRepliedByAdmin = latestMsg && (latestMsg.sender === 'admin' || latestMsg.sender === 'ai');

        if (alreadyRepliedByAdmin) {
          return { aiResponded, reply: null };
        }

        const profile = await resolveDynamicBusinessProfile(db, req);
        const assistantName = `${profile.shortName || profile.name} Assistant`;
        const aiSenderName = `${profile.shortName || profile.name} AI Assistant`;

        const history = recentDocs
          .reverse()
          .map(d => `${d.data().sender === 'admin' ? assistantName : (d.data().senderName || 'Visitor')}: ${d.data().text}`)
          .join('\n');

        const aiConfig: AIConfig = {
          provider: aiSettings.provider || 'gemini',
          endpoint: aiSettings.endpoint,
          apiKey: aiSettings.apiKey || process.env.GEMINI_API_KEY,
          model: aiSettings.model || process.env.AI_MODEL || process.env.GEMINI_MODEL || (aiSettings.provider === 'ollama' ? 'llama3.2:latest' : ''),
          maxTokens: 200,
          temperature: 0.7
        };

        const customRules = (aiSettings.liveChatPromptRules || profile.customRules || '').trim();
        const liveKnowledge = getDynamicLiveChatKnowledge(profile);

        const visitorPageContext = pathname ? `\nVISITOR BROWSING LOCATION: Visitor is currently browsing "${pathname}" on the site.` : '';

        const systemPrompt = `You are the friendly, helpful, and consultative AI Live Chat Assistant for ${profile.name}.
You are speaking live on the website to a visitor named "${visitorName}".${visitorPageContext}

${liveKnowledge}

${customRules ? `\nCUSTOM ADMIN OVERRIDE RULES:\n${customRules}` : ''}

CONVERSATION & PACING GUIDELINES:
- Keep responses warm, natural, human, and concise (2-4 sentences max).
- Answer the visitor's questions directly and conversationally.
- DO NOT pitch or include a booking button on casual greetings (e.g. "hi", "hey") or basic informational questions. First build rapport and answer their question directly.
- ONLY suggest booking an appointment when the visitor asks about pricing, quotes, booking, appointments, or expresses clear interest in working together.
- When naturally recommending an appointment based on the pacing rules, write:
  [action:book service="<ServiceName>"]
  Using one of the core service categories: "Audio Engineering", "AI-Powered Creative Services", "Website & Software Services", or "Technology & Consulting" (or relevant consultation). This opens the booking modal with that service preselected.
- If they want to get in touch, leave their info, or request a quote/connect, write:
  [action:connect service="<ServiceName>"]
  Matching the service they are interested in (e.g. [action:connect service="Audio Engineering"]). This opens the connect form with that service checkbox preselected.
- Never include more than one action button in a single message.

Recent Conversation:
${history || `Visitor: ${message}`}

Respond directly to ${visitorName}:`;

        aiReplyText = await callAI(aiConfig, systemPrompt, false);
        aiReplyText = aiReplyText.trim();

        if (aiReplyText) {
          // Write AI response to messages subcollection
          const msgId = `msg_${Date.now()}`;
          await db.collection('chats').doc(sessionId).collection('messages').doc(msgId).set({
            text: aiReplyText,
            sender: 'admin',
            senderName: aiSenderName,
            isAiGenerated: true,
            createdAt: new Date()
          });

          // Update active session metadata
          const sessionUpdate = {
            lastMessage: `${aiSenderName}: ${aiReplyText}`,
            lastMessageAt: new Date(),
            hasUnreadUser: true,
            hasUnreadAdmin: false
          };

          await Promise.all([
            db.collection('activeSessions').doc(sessionId).set(sessionUpdate, { merge: true }),
            db.collection('chats').doc(sessionId).set(sessionUpdate, { merge: true })
          ]);

          aiResponded = true;

          // Notify Google Chat about the AI Live Chat response (asynchronously)
          sendGoogleChatMessage(
            `💬 *Live Chat AI Assistant Replied to ${visitorName}*\n*Visitor Asked:* "${message}"\n*AI Replied:* "${aiReplyText}"\n*Live Chat Session:* ${dashboardUrl}`
          ).catch(chatPingErr => {
            console.warn('[Live Chat AI] Google Chat ping failed:', chatPingErr);
          });
        }

        return { aiResponded, reply: aiReplyText || null };
      } catch (aiErr: any) {
        console.error('[Live Chat AI Assistant Error]:', aiErr);
        // Write visible diagnostic notification into chat session so visitor and admin are never left in the dark
        try {
          const db = getAdminDb();
          if (db && sessionId) {
            const errMsgId = `msg_diag_${Date.now()}`;
            await db.collection('chats').doc(sessionId).collection('messages').doc(errMsgId).set({
              text: `⚠️ AI Assistant Offline: ${aiErr.message || 'Configuration error'}. (Configure API Key in Dashboard > AI Automation)`,
              sender: 'system',
              senderName: 'System Notice',
              createdAt: new Date()
            });
            await db.collection('activeSessions').doc(sessionId).set({
              lastMessage: `System Notice: ⚠️ AI Configuration Error`,
              lastMessageAt: new Date(),
              hasUnreadUser: true
            }, { merge: true });
          }
        } catch (dbErr) {
          console.warn('Failed to record AI error message in chat:', dbErr);
        }
        return { aiResponded: false, reply: null, error: aiErr.message };
      }
    })();

    // Staff notifications (email, chat ping) run in background without stalling live chat
    staffNotificationsPromise.catch(err => console.error("Staff notification background error:", err));

    // Await AI response directly for fastest user response time
    const aiResult = await aiChatPromise;

    return res.status(200).json({ 
      success: true, 
      aiResponded: aiResult.aiResponded, 
      reply: aiResult.reply,
      ...(aiResult.error ? { aiError: aiResult.error } : {})
    });
  } catch (error: any) {
    console.error("Notification failed (Fatal):", error);
    return res.status(500).json({ 
      error: "Failed to send notification", 
      details: error.message,
      stack: error.stack
    });
  }
}


