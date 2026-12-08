// Sends email from the firm's Microsoft 365 mailbox through Microsoft Graph,
// and records every attempt in Firebase's emailLog.
import { db, FieldValue } from './firebase.js';
import { graph } from './graph.js';

// In "log" mode nothing is sent; useful for testing before Microsoft is set up.
const mailMode = () => (process.env.MAIL_MODE || 'graph').toLowerCase();

/**
 * Send one email and log it.
 * @param {object} m  { to, subject, html, type, replyTo?, attachments?: [{name, content, contentType}], refs?: {bookingId,...} }
 * @returns {Promise<{ok:boolean, error?:string, logId:string}>}
 */
export async function sendMail(m) {
  const sender = process.env.MAIL_SENDER;
  let result;
  try {
    if (mailMode() === 'log') {
      console.log(`[MAIL_MODE=log] ${m.type} to ${m.to}: ${m.subject}`);
      result = { ok: true, mode: 'log' };
    } else {
      if (!sender) throw new Error('MAIL_SENDER is not set in Vercel.');
      const message = {
        subject: m.subject,
        body: { contentType: 'HTML', content: m.html },
        toRecipients: [{ emailAddress: { address: m.to } }],
        ...(m.replyTo ? { replyTo: [{ emailAddress: { address: m.replyTo } }] } : {}),
        ...(m.attachments?.length
          ? {
              attachments: m.attachments.map((a) => ({
                '@odata.type': '#microsoft.graph.fileAttachment',
                name: a.name,
                contentType: a.contentType,
                contentBytes: Buffer.from(a.content, 'utf8').toString('base64'),
              })),
            }
          : {}),
      };
      await graph('POST', `/users/${encodeURIComponent(sender)}/sendMail`, { message, saveToSentItems: true });
      result = { ok: true, mode: 'graph' };
    }
  } catch (err) {
    console.error('sendMail failed', err);
    result = { ok: false, error: String(err.message || err) };
  }

  const ref = await db().collection('emailLog').add({
    to: m.to,
    subject: m.subject,
    type: m.type,
    from: sender || null,
    ...(m.refs || {}),
    sentAt: FieldValue.serverTimestamp(),
    status: result.ok ? 'sent' : 'failed',
    mode: result.mode || mailMode(),
    error: result.error || null,
  });
  return { ...result, logId: ref.id };
}
