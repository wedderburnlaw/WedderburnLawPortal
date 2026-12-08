import bookingEmail from '../api-handlers/_booking-email.js';
import bookingCancel from '../api-handlers/_booking-cancel.js';
import bookingReschedule from '../api-handlers/_booking-reschedule.js';
import calendarInsert from '../api-handlers/_calendar-insert.js';
import capturePayment from '../api-handlers/_capture-payment.js';
import chatNotification from '../api-handlers/_chat-notification.js';
import contact from '../api-handlers/_contact.js';
import emailBlast from '../api-handlers/_email-blast.js';
import fetchIcal from '../api-handlers/_fetch-ical.js';
import inactivityEmail from '../api-handlers/_inactivity-email.js';
import inviteStaff from '../api-handlers/_invite-staff.js';
import refundPayment from '../api-handlers/_refund-payment.js';
import stripeIntent from '../api-handlers/_stripe-intent.js';
import stripeWebhook from '../api-handlers/_stripe-webhook.js';
import syncSheets from '../api-handlers/_sync-sheets.js';
import sendSms from '../api-handlers/_send-sms.js';
import shippo from '../api-handlers/_shippo.js';
import smsBlast from '../api-handlers/_sms-blast.js';
import smsWebhook from '../api-handlers/_sms-webhook.js';
import smsRegisterWebhook from '../api-handlers/_sms-register-webhook.js';
import smsWelcome from '../api-handlers/_sms-welcome.js';
import vcard from '../api-handlers/_vcard.js';
import sendTicketSms from '../api-handlers/_send-ticket-sms.js';
import calendarFreebusy from '../api-handlers/_calendar-freebusy.js';
import invoiceSend from '../api-handlers/_invoice-send.js';
import connectCreateAccount from '../api-handlers/_connect-create-account.js';
import connectCreateAccountLink from '../api-handlers/_connect-create-account-link.js';
import connectCreateLoginLink from '../api-handlers/_connect-create-login-link.js';
import connectTransfer from '../api-handlers/_connect-transfer.js';
import exchangeContact from '../api-handlers/_exchange-contact.js';
import siteStatusHandler from '../api-handlers/_site-status.js';
import bookingRequest from '../api-handlers/_booking-request.js';
import crmEmail from '../api-handlers/_crm-email.js';
import requestImplementationInvoice from '../api-handlers/_request-implementation-invoice.js';
import subscriptionCheckout from '../api-handlers/_subscription-checkout.js';
import customerPortal from '../api-handlers/_customer-portal.js';
import contractSend from '../api-handlers/_contract-send.js';
import systemDiagnostics from '../api-handlers/_system-diagnostics.js';
import verifyLicense from '../api-handlers/_verify-license.js';
import claimOwner from '../api-handlers/_claim-owner.js';
import adminClientUpdate from '../api-handlers/_admin-client-update.js';
import engineUpdate from '../api-handlers/_engine-update.js';
import engineDownload from '../api-handlers/_engine-download.js';
import chatSession from '../api-handlers/_chat-session.js';
import storePages from '../api-handlers/_store-pages.js';
import aiAutomation from '../api-handlers/_ai-automation.js';
import sitemapHandler from '../api-handlers/_sitemap.js';
import emailInbound from '../api-handlers/_email-inbound.js';
import emailSync from '../api-handlers/_email-sync.js';
import appleWebhook from '../api-handlers/_apple-webhook.js';
import dialogflowFulfillment from '../api-handlers/_dialogflow-fulfillment.js';
import salesNotification from '../api-handlers/_sales-notification.js';
import socialHandler from '../api-handlers/_social.js';
import { verifyAdminToken } from '../api-handlers/utils/firebaseAdmin.js';

export default async function handler(req: any, res: any) {
  try {
    let { path } = req.query;
    if (Array.isArray(path)) {
      path = path.join('/');
    }
    if (typeof path === 'string') {
      path = path.replace(/^\/+/, '').replace(/\/+$/, '');
    }
    if (!path && req.url) {
      try {
        const parsed = new URL(req.url, 'https://localhost');
        path = parsed.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
      } catch (e) {}
    }

    if (!path || path === 'router' || path === 'health' || path === 'ping') {
      return res.status(200).json({ ok: true, message: '71 Sovereign Gateway Active', timestamp: new Date().toISOString() });
    }

    const routes: Record<string, any> = {
      'email-sync': emailSync,
      '_email-sync': emailSync,
      'email-inbound': emailInbound,
      '_email-inbound': emailInbound,
    'dialogflow': dialogflowFulfillment,
    '_dialogflow': dialogflowFulfillment,
    'dialogflow/booking': dialogflowFulfillment,
    '_dialogflow/booking': dialogflowFulfillment,
    'sitemap': sitemapHandler,
    '_sitemap': sitemapHandler,
    'ai-automation': aiAutomation,
    '_ai-automation': aiAutomation,
    'store-pages': storePages,
    '_store-pages': storePages,
    'chat-session': chatSession,
    '_chat-session': chatSession,
    'system-diagnostics': systemDiagnostics,
    '_system-diagnostics': systemDiagnostics,
    'request-implementation-invoice': requestImplementationInvoice,
    'booking-request': bookingRequest,
    'booking-email': bookingEmail,
    'crm-email': crmEmail,
    '_crm-email': crmEmail,
    'booking-cancel': bookingCancel,
    'booking-reschedule': bookingReschedule,
    'calendar/insert': calendarInsert,
    'calendar/freebusy': calendarFreebusy,
    'capture-payment': capturePayment,
    'chat-notification': chatNotification,
    'contact': contact,
    'exchange-contact': exchangeContact,
    'email-blast': emailBlast,
    'fetch-ical': fetchIcal,
    'inactivity-email': inactivityEmail,
    'invite-staff': inviteStaff,
    'refund-payment': refundPayment,
    'send-sms': sendSms,
    'stripe-intent': stripeIntent,
    'stripe-webhook': stripeWebhook,
    '_stripe-webhook': stripeWebhook,
    'webhook': stripeWebhook,
    '_webhook': stripeWebhook,
    'sync-sheets': syncSheets,
    'shippo': shippo,
    'sms-blast': smsBlast,
    'sms-webhook': smsWebhook,
    'apple-webhook': appleWebhook,
    '_apple-webhook': appleWebhook,
    'sms-register-webhook': smsRegisterWebhook,
    'sms-welcome': smsWelcome,
    'vcard': vcard,
    'send-ticket-sms': sendTicketSms,
    'invoice-send': invoiceSend,
    '_invoice-send': invoiceSend,
    'contract-send': contractSend,
    '_contract-send': contractSend,
    'connect/create-account': connectCreateAccount,
    'connect/create-account-link': connectCreateAccountLink,
    'connect/create-login-link': connectCreateLoginLink,
    'connect/transfer': connectTransfer,
    'subscription-checkout': subscriptionCheckout,
    'customer-portal': customerPortal,
    'verify-license': verifyLicense,
    '_verify-license': verifyLicense,
    'claim-owner': claimOwner,
    '_claim-owner': claimOwner,
    'admin-client-update': adminClientUpdate,
    '_admin-client-update': adminClientUpdate,
    'engine-update': engineUpdate,
    '_engine-update': engineUpdate,
    'engine-download': engineDownload,
    '_engine-download': engineDownload,
    'sales-notification': salesNotification,
    '_sales-notification': salesNotification,
    'notify-sale': salesNotification,
    '_notify-sale': salesNotification,
    'social': socialHandler,
    '_social': socialHandler,
    'social/stats': socialHandler,
    '_social/stats': socialHandler,
    'site-status': siteStatusHandler,
  };

  const handlerFn = routes[path as string];
  
  if (handlerFn) {
    // List of sensitive endpoints that require admin authentication
    const protectedRoutes = [
      'admin-client-update',
      '_admin-client-update',
      'capture-payment',
      'email-blast',
      'invite-staff',
      'refund-payment',
      'sync-sheets',
      'sms-blast',
      'shippo',
      'send-sms',
      'fetch-ical',
      'connect/transfer'
    ];

    if (protectedRoutes.includes(path as string)) {
      try {
        await verifyAdminToken(req);
      } catch (error: any) {
        console.error(`Authentication failed for ${path}:`, error.message);
        return res.status(401).json({ error: 'Unauthorized', details: error.message });
      }
    }

    try {
      return await handlerFn(req, res);
    } catch (handlerErr: any) {
      console.error(`[Router] Unhandled error in handler for ${path}:`, handlerErr);
      return res.status(500).json({
        error: handlerErr.message || 'Internal Server Error',
        details: handlerErr.stack || String(handlerErr)
      });
    }
  }
  
    return res.status(404).json({ error: 'Endpoint not found in router' });
  } catch (fatal: any) {
    console.error('[Router Fatal Error]:', fatal);
    return res.status(500).json({
      error: fatal.message || 'Internal Server Error',
      details: fatal.stack || String(fatal)
    });
  }
}
