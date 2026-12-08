// Email wording and layout. Large type and plain structure for older readers.
import { fmtWhen, TZ } from './time.js';

export const FIRM = {
  name: 'Wedderburn Law',
  phone: '(201) 898-0287',
  phoneHref: '+12018980287',
  email: 'info@wedderburnlaw.com',
};

export const siteUrl = () => (process.env.SITE_URL || 'https://wedderburnlaw.com').replace(/\/+$/, '');

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function shell(title, inner) {
  return `<!DOCTYPE html><html><body style="margin:0;background:#faf9f7;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f7;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-top:6px solid #5c2d91;">
<tr><td style="padding:28px 32px 8px;font-family:Georgia,serif;font-size:15px;letter-spacing:3px;text-transform:uppercase;color:#5c2d91;">Wedderburn Law</td></tr>
<tr><td style="padding:8px 32px 0;font-family:Georgia,serif;font-size:30px;line-height:1.25;color:#1a1228;">${title}</td></tr>
<tr><td style="padding:20px 32px 28px;font-family:Arial,Helvetica,sans-serif;font-size:18px;line-height:1.6;color:#1a1a2e;">${inner}</td></tr>
<tr><td style="padding:20px 32px 28px;border-top:1px solid #e0ddd8;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#4a4540;">
Questions? Call <a href="tel:${FIRM.phoneHref}" style="color:#5c2d91">${FIRM.phone}</a> or reply to this email.<br>
Wedderburn Law LLC · Estate Planning &amp; Elder Law · New York &amp; New Jersey<br>
<span style="font-size:13px;color:#6a6560">Attorney Advertising. This email is not legal advice and does not create an attorney-client relationship.</span>
</td></tr></table></td></tr></table></body></html>`;
}

export function inquiryEmails(inq) {
  const labels = { 'estate-planning': 'Estate Planning', 'elder-law': 'Elder Law', 'small-business': 'Small Business Planning', unsure: 'Not sure yet' };
  const topic = labels[inq.service] || inq.service || 'Not given';
  return {
    staff: {
      subject: `Consultation request: ${inq.name}`,
      html: shell(
        'New consultation request',
        `<p style="margin:0">Name: ${esc(inq.name)}<br>Email: ${esc(inq.email)}<br>Phone: ${esc(inq.phone || '—')}<br>Planning for: ${esc(topic)}</p>
<p style="margin:12px 0 0">Reply to this email to answer them directly.</p>`
      ),
    },
    client: {
      subject: 'We received your request — Wedderburn Law',
      html: shell(
        'Thank you for reaching out.',
        `<p style="margin:0 0 12px">Dear ${esc(inq.name)},</p>
<p style="margin:0 0 12px">We received your request for a consultation about <strong>${esc(topic)}</strong>. We will contact you within one business day to find a time.</p>
<p style="margin:0">If it is urgent, please call us at <a href="tel:${FIRM.phoneHref}" style="color:#5c2d91">${FIRM.phone}</a>.</p>`
      ),
    },
  };
}


/* ── Appointment emails ── */
export const manageLink = (b) => `${siteUrl()}/manage.html?b=${encodeURIComponent(b.id)}&t=${encodeURIComponent(b.token)}`;

function apptBlock(b, tz, extraRows = '') {
  const w = fmtWhen(b.start, tz);
  const row = (k, v) => `<tr><td style="padding:6px 0;color:#6a6560;width:110px;vertical-align:top">${k}</td><td style="padding:6px 0">${v}</td></tr>`;
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:18px 0;padding:16px 20px;background:#f0eaf9;font-size:18px;">
${row('Meeting', `<strong>${esc(b.typeName)}</strong>`)}
${row('Date', esc(w.date))}
${row('Time', `${esc(w.time)} <span style="color:#6a6560">(${esc(w.zone)})</span>`)}
${row('Length', `${b.durationMin} minutes`)}
${row('Where', esc(b.locationText))}
${extraRows}</table>`;
}

const joinButton = (b) => (b.joinUrl
  ? `<p style="margin:0 0 14px"><a href="${esc(b.joinUrl)}" style="display:inline-block;background:#5c2d91;color:#ffffff;padding:14px 26px;text-decoration:none;font-size:18px">Join the video call</a></p>`
  : '');
const manageLine = (b) => `<p style="margin:18px 0 0;font-size:16px;color:#4a4540">Need a different time? <a href="${manageLink(b)}" style="color:#5c2d91">Reschedule or cancel</a>.</p>`;

export function confirmEmail(b) {
  const tz = b.invitee.timezone || TZ;
  if (b.approval === 'pending') return {
    subject: `Request received: ${b.typeName} on ${fmtWhen(b.start, tz).date}`,
    html: shell('We received your request.', `<p style="margin:0 0 12px">Dear ${esc(b.invitee.name)},</p>
<p style="margin:0 0 12px">Thank you. We are holding the time below for you. <strong>Kimberly will confirm it by email shortly</strong>, or suggest another time if this one does not work.</p>
${apptBlock(b, tz)}
${manageLine(b)}`),
  };
  return {
    subject: `Confirmed: ${b.typeName} on ${fmtWhen(b.start, tz).date}`,
    html: shell('Your appointment is confirmed.', `<p style="margin:0 0 12px">Dear ${esc(b.invitee.name)},</p>
<p style="margin:0 0 12px">Thank you for scheduling with Wedderburn Law. Here are your details:</p>
${apptBlock(b, tz)}${joinButton(b)}
${b.confirmationNote ? `<p style="margin:0 0 12px">${esc(b.confirmationNote).replace(/\n/g, '<br>')}</p>` : ''}
<p style="margin:0 0 12px">A calendar invitation is attached so you can add this to your phone or calendar. We will send you a reminder before the meeting.</p>
${manageLine(b)}`),
  };
}

export function reminderEmailFor(b, nowMs = Date.now()) {
  const tz = b.invitee.timezone || TZ;
  const w = fmtWhen(b.start, tz);
  const mins = Math.round((Date.parse(b.start) - nowMs) / 60000);
  const when = mins <= 90 ? `in about ${Math.max(5, Math.round(mins / 5) * 5)} minutes` : (fmtWhen(new Date(nowMs).toISOString(), tz).date === w.date ? `today at ${w.time}` : `on ${w.date} at ${w.time}`);
  return {
    subject: `Reminder: ${b.typeName} ${when}`,
    html: shell('A friendly reminder.', `<p style="margin:0 0 12px">Dear ${esc(b.invitee.name)},</p>
<p style="margin:0 0 12px">Your appointment with Wedderburn Law is ${esc(when)}.</p>
${apptBlock(b, tz)}${joinButton(b)}${manageLine(b)}`),
  };
}

export function rescheduledEmail(b, oldStart) {
  const tz = b.invitee.timezone || TZ;
  const old = fmtWhen(oldStart, tz);
  return {
    subject: `Rescheduled: ${b.typeName} — now ${fmtWhen(b.start, tz).date}`,
    html: shell('Your appointment has moved.', `<p style="margin:0 0 12px">Dear ${esc(b.invitee.name)},</p>
<p style="margin:0 0 12px">Your appointment has been changed to the new time below. The updated calendar invitation is attached.</p>
${apptBlock(b, tz, `<tr><td style="padding:6px 0;color:#6a6560;vertical-align:top">Was</td><td style="padding:6px 0;text-decoration:line-through;color:#6a6560">${esc(old.date)}, ${esc(old.time)}</td></tr>`)}
${joinButton(b)}${manageLine(b)}`),
  };
}

export function cancelledEmail(b, byFirm) {
  const tz = b.invitee.timezone || TZ;
  return {
    subject: `Cancelled: ${b.typeName} on ${fmtWhen(b.start, tz).date}`,
    html: shell('Your appointment is cancelled.', `<p style="margin:0 0 12px">Dear ${esc(b.invitee.name)},</p>
<p style="margin:0 0 12px">${byFirm ? 'We are sorry — we had to cancel the appointment below.' : 'As you asked, we have cancelled the appointment below.'}</p>
${apptBlock(b, tz)}
${b.cancelReason ? `<p style="margin:0 0 12px">Note: ${esc(b.cancelReason)}</p>` : ''}
<p style="margin:0">To choose a new time, visit <a href="${siteUrl()}/book.html?type=${encodeURIComponent(b.typeSlug)}" style="color:#5c2d91">our scheduling page</a> or call <a href="tel:${FIRM.phoneHref}" style="color:#5c2d91">${FIRM.phone}</a>.</p>`),
  };
}

// Notice to the firm (new, moved or cancelled).
export function hostNotice(kind, b, extra = '') {
  const w = fmtWhen(b.start, TZ);
  const titles = {
    new: b.approval === 'pending' ? 'New request — please confirm' : 'New appointment',
    rescheduled: 'Appointment rescheduled', cancelled: 'Appointment cancelled',
    accepted: 'Client accepted your proposed time', kept: 'Client kept the original time',
  };
  const answers = Object.entries(b.answersLabeled || {}).map(([k, v]) => `<p style="margin:0 0 10px"><strong>${esc(k)}</strong><br>${esc(v).replace(/\n/g, '<br>')}</p>`).join('');
  return {
    subject: `${titles[kind]}: ${b.invitee.name} — ${b.typeName}, ${w.date} ${w.time}`,
    html: shell(titles[kind], `${apptBlock(b, TZ)}
<p style="margin:0 0 12px">Name: ${esc(b.invitee.name)}<br>Email: ${esc(b.invitee.email)}<br>Phone: ${esc(b.invitee.phone || '—')}<br>Their time zone: ${esc(b.invitee.timezone || TZ)}</p>
${answers}${extra}
<p style="margin:12px 0 0"><a href="${siteUrl()}/admin/" style="color:#5c2d91">Open the dashboard</a></p>`),
  };
}

// Calendar file. method: PUBLISH (new / moved) or CANCEL.
export function bookingIcs(b, method = 'PUBLISH') {
  const stamp = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const text = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const desc = [`${b.typeName} with Wedderburn Law.`, b.joinUrl ? `Join: ${b.joinUrl}` : '', `Reschedule or cancel: ${manageLink(b)}`, `Questions: ${FIRM.phone}`].filter(Boolean).join('\n\n');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wedderburn Law//Scheduling//EN', `METHOD:${method}`, 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${b.id}@wedderburnlaw.com`,
    `SEQUENCE:${b.sequence || 0}`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(b.start)}`,
    `DTEND:${stamp(b.end)}`,
    `SUMMARY:${text(`${b.typeName} — Wedderburn Law`)}`,
    `LOCATION:${text(b.locationText)}`,
    `DESCRIPTION:${text(desc)}`,
    method === 'CANCEL' ? 'STATUS:CANCELLED' : 'STATUS:CONFIRMED',
    ...(method === 'CANCEL' ? [] : ['BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${text(b.typeName)}`, 'END:VALARM']),
    'END:VEVENT', 'END:VCALENDAR',
  ];
  const fold = (line) => {
    const out = [];
    let rest = line;
    while (Buffer.byteLength(rest, 'utf8') > 75) {
      let cut = 75;
      while (Buffer.byteLength(rest.slice(0, cut), 'utf8') > 75) cut--;
      out.push(rest.slice(0, cut));
      rest = ' ' + rest.slice(cut);
    }
    out.push(rest);
    return out.join('\r\n');
  };
  return { name: method === 'CANCEL' ? 'cancelled.ics' : 'appointment.ics', contentType: `text/calendar; charset=utf-8; method=${method}`, content: lines.map(fold).join('\r\n') + '\r\n' };
}

// The firm confirmed a booking that was waiting for approval.
export function approvedEmail(b) {
  const tz = b.invitee.timezone || TZ;
  return {
    subject: `Confirmed: ${b.typeName} on ${fmtWhen(b.start, tz).date}`,
    html: shell('Your appointment is confirmed.', `<p style="margin:0 0 12px">Dear ${esc(b.invitee.name)},</p>
<p style="margin:0 0 12px">Good news — Kimberly has confirmed your appointment.</p>
${apptBlock(b, tz)}${joinButton(b)}
${b.confirmationNote ? `<p style="margin:0 0 12px">${esc(b.confirmationNote).replace(/\n/g, '<br>')}</p>` : ''}
<p style="margin:0 0 12px">A calendar invitation is attached. We will send you a reminder before the meeting.</p>
${manageLine(b)}`),
  };
}

// The firm suggests other times. Each time is a button the client can press.
export const proposalLink = (b, i) => `${manageLink(b)}&accept=${i}`;
export function proposalEmail(b) {
  const tz = b.invitee.timezone || TZ;
  const p = b.proposal || { times: [] };
  const buttons = p.times.map((iso, i) => {
    const w = fmtWhen(iso, tz);
    return `<p style="margin:0 0 10px"><a href="${proposalLink(b, i)}" style="display:block;background:#5c2d91;color:#ffffff;padding:14px 20px;text-decoration:none;font-size:18px">${esc(w.date)} at ${esc(w.time)}</a></p>`;
  }).join('');
  return {
    subject: `New time suggested for your ${b.typeName}`,
    html: shell('Could we meet at another time?', `<p style="margin:0 0 12px">Dear ${esc(b.invitee.name)},</p>
<p style="margin:0 0 12px">Kimberly would like to suggest ${p.times.length > 1 ? 'a few other times' : 'another time'} for your appointment. Your current time is:</p>
${apptBlock(b, tz)}
${p.note ? `<p style="margin:0 0 12px"><strong>Message from Kimberly:</strong><br>${esc(p.note).replace(/\n/g, '<br>')}</p>` : ''}
<p style="margin:0 0 12px"><strong>Press the time that works for you</strong> (times shown in ${esc(fmtWhen(b.start, tz).zone)}):</p>
${buttons}
<p style="margin:18px 0 0;font-size:16px;color:#4a4540">None of these work? <a href="${manageLink(b)}" style="color:#5c2d91">Keep your original time or choose another</a>, or call us.</p>`),
  };
}

// Client login: a sign-in link (or a friendly note if we have no appointments for that address).
export function clientLinkEmail(link, found) {
  if (!found) return {
    subject: 'Your sign-in request — Wedderburn Law',
    html: shell('We couldn’t find any appointments.', `<p style="margin:0 0 12px">Someone (hopefully you) asked to sign in to see appointments with Wedderburn Law using this email address, but we don't have any appointments under it.</p>
<p style="margin:0 0 12px">If you booked with a different email address, please try that one. To book a free 15-minute call, visit <a href="${siteUrl()}/book.html" style="color:#5c2d91">our scheduling page</a>.</p>
<p style="margin:0">If you didn't ask for this, you can ignore this email.</p>`),
  };
  return {
    subject: 'Your sign-in link — Wedderburn Law',
    html: shell('Here is your sign-in link.', `<p style="margin:0 0 16px">Press the button to see your appointments with Wedderburn Law. You can reschedule or cancel from there.</p>
<p style="margin:0 0 16px"><a href="${esc(link)}" style="display:inline-block;background:#5c2d91;color:#ffffff;padding:16px 28px;text-decoration:none;font-size:19px">See my appointments</a></p>
<p style="margin:0 0 12px;font-size:16px;color:#4a4540">This link works for 24 hours. Please don't forward it — anyone with the link can see your appointments.</p>
<p style="margin:0;font-size:16px;color:#4a4540">If you didn't ask for this, you can ignore this email.</p>`),
  };
}
