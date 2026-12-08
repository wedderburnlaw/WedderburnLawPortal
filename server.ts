import express from "express";
import http from "http";
import path from "path";
import { createServer as createViteServer } from "vite";
import { Server as SocketIOServer } from "socket.io";
import nodemailer from "nodemailer";
import { google } from "googleapis";
import Stripe from "stripe";
import * as ics from 'ics';
import "dotenv/config";
import fs from 'fs';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_dummy', {
  apiVersion: '2026-06-24.dahlia',
});

// -- Google Calendar Auth --
const LEGACY_KEY = path.join(process.cwd(), 'api', 'services-95ecc-6dc61df06753.json');
const TEMPLATE_KEY = path.join(process.cwd(), 'api', 'firebase-service-account.json');

const KEY_PATH = fs.existsSync(LEGACY_KEY) ? LEGACY_KEY : TEMPLATE_KEY;

let calendarAuth;
if (fs.existsSync(KEY_PATH)) {
  calendarAuth = new google.auth.GoogleAuth({
    keyFile: KEY_PATH,
    scopes: ['https://www.googleapis.com/auth/calendar.readonly', 'https://www.googleapis.com/auth/calendar.events'],
  });
}
const calendar = google.calendar({ version: 'v3', auth: calendarAuth });
// --------------------------

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Store rawBody on request during express.json parsing so Stripe webhook signature verification can always access it
  app.use(express.json({
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    }
  }));
  app.use(express.urlencoded({ extended: true }));

  // Import and register Stripe webhook handler early so it receives rawBody
  const stripeWebhookHandler = (await import('./api-handlers/_stripe-webhook.ts')).default;
  app.post('/api/webhook', stripeWebhookHandler);
  app.post('/api/stripe-webhook', stripeWebhookHandler);
  app.post('/api/_stripe-webhook', stripeWebhookHandler);

  // API Routes


  app.post('/api/stripe-intent', async (req, res) => {
    try {
      const { amount, manualCapture } = req.body;
      
      // Amount comes from frontend in dollars. Stripe requires cents.
      const totalAmount = Math.round(amount * 100);
      
      // Minimum charge for Stripe is 50 cents
      if (totalAmount < 50) {
        return res.status(400).json({ error: "Amount must be at least $0.50" });
      }

      const intentParams: any = {
        amount: totalAmount,
        currency: "usd",
        metadata: req.body.metadata || {},
        automatic_payment_methods: {
          enabled: true,
        },
      };

      if (manualCapture) {
        intentParams.capture_method = 'manual';
      }

      // Create a PaymentIntent with the order amount and currency
      const paymentIntent = await stripe.paymentIntents.create(intentParams);

      res.send({
        clientSecret: paymentIntent.client_secret,
      });
    } catch (error: any) {
      console.error("Stripe error:", error);
      res.status(400).send({
        error: error.message || "Something went wrong with the payment",
      });
    }
  });

  app.post('/api/capture-payment', async (req, res) => {
    try {
      const { paymentIntentId, amountToCapture } = req.body;
      if (!paymentIntentId) {
        return res.status(400).json({ error: "Missing paymentIntentId" });
      }

      // If amountToCapture is provided, capture that specific amount, else capture full authorized amount
      const captureParams = amountToCapture ? { amount_to_capture: Math.round(amountToCapture * 100) } : {};
      
      const intent = await stripe.paymentIntents.capture(paymentIntentId, captureParams);
      res.json({ success: true, status: intent.status });
    } catch (error: any) {
      console.error("Capture error:", error);
      res.status(400).json({ error: error.message || "Capture failed" });
    }
  });

  app.post('/api/create-checkout-session', async (req, res) => {
    try {
      const { items, orderId, successUrl, cancelUrl } = req.body;
      
      if (!items || !items.length) {
        return res.status(400).json({ error: "No items provided" });
      }

      const lineItems = items.map((item: any) => {
        const priceData: any = {
          currency: 'usd',
          product_data: {
            name: item.name,
            images: item.imageUrl ? [item.imageUrl] : [],
          },
          unit_amount: Math.round(item.price * 100),
        };

        if (item.isRecurring) {
          priceData.recurring = {
            interval: item.recurringInterval || 'month',
          };
        }

        return {
          price_data: priceData,
          quantity: item.quantity || 1,
        };
      });

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: lineItems,
        mode: lineItems.some(li => li.price_data.recurring) ? 'subscription' : 'payment',
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata: {
          orderId: orderId
        }
      });

      res.json({ url: session.url, sessionId: session.id });
    } catch (error: any) {
      console.error("Checkout Session error:", error);
      res.status(400).json({ error: error.message || "Checkout session failed" });
    }
  });

  app.post('/api/subscription-checkout', async (req, res) => {
    try {
      const { planId, customerEmail, customerId, planName, planPrice, interval, returnUrl } = req.body;
      if (!customerEmail) {
        return res.status(400).json({ error: "Customer email is required" });
      }

      const price = Number(planPrice || 49);
      const recurringInterval = (interval === 'year' ? 'year' : 'month') as 'month' | 'year';
      const origin = returnUrl || req.headers.origin || 'http://localhost:3000';

      const existingCustomers = await stripe.customers.list({
        email: customerEmail.trim().toLowerCase(),
        limit: 1
      });

      let stripeCustomerId: string | undefined = undefined;
      if (existingCustomers.data && existingCustomers.data.length > 0) {
        stripeCustomerId = existingCustomers.data[0].id;
      }

      const sessionParams: Stripe.Checkout.SessionCreateParams = {
        payment_method_types: ['card'],
        mode: 'subscription',
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: `${planName || 'Membership'} Tier`,
                description: 'Exclusive member perks, studio discounts, and benefits.'
              },
              unit_amount: Math.round(price * 100),
              recurring: {
                interval: recurringInterval
              }
            },
            quantity: 1
          }
        ],
        metadata: {
          type: 'membership_subscription',
          planId: planId || 'plan',
          planName: planName || 'VIP Member',
          customerId: customerId || customerEmail,
          customerEmail: customerEmail
        },
        subscription_data: {
          metadata: {
            type: 'membership_subscription',
            planId: planId || 'plan',
            planName: planName || 'VIP Member',
            customerId: customerId || customerEmail,
            customerEmail: customerEmail
          }
        },
        success_url: `${origin}/portal/dashboard?session_id={CHECKOUT_SESSION_ID}&subscribed=true`,
        cancel_url: `${origin}/portal/dashboard?cancelled=true`
      };

      if (stripeCustomerId) {
        sessionParams.customer = stripeCustomerId;
      } else {
        sessionParams.customer_email = customerEmail.trim().toLowerCase();
      }

      const session = await stripe.checkout.sessions.create(sessionParams);
      res.json({ url: session.url, sessionId: session.id });
    } catch (err: any) {
      console.error("Subscription checkout error:", err);
      res.status(400).json({ error: err.message || "Failed to create subscription checkout session" });
    }
  });

  app.post('/api/customer-portal', async (req, res) => {
    try {
      const { customerEmail, returnUrl } = req.body;
      if (!customerEmail) {
        return res.status(400).json({ error: "customerEmail is required" });
      }

      const cleanEmail = customerEmail.trim().toLowerCase();
      const existing = await stripe.customers.list({ email: cleanEmail, limit: 1 });
      if (!existing.data || existing.data.length === 0) {
        return res.status(404).json({ error: "No active Stripe customer found for this email." });
      }

      const origin = returnUrl || req.headers.origin || 'http://localhost:3000';
      const portalSession = await stripe.billingPortal.sessions.create({
        customer: existing.data[0].id,
        return_url: `${origin}/portal/dashboard`
      });

      res.json({ url: portalSession.url });
    } catch (err: any) {
      console.error("Customer portal error:", err);
      res.status(400).json({ error: err.message || "Failed to create portal session" });
    }
  });

  // -- Stripe Connect APIs --
  app.post("/api/connect/create-account", async (req, res) => {
    try {
      const { email } = req.body;
      const account = await stripe.accounts.create({
        type: 'express',
        email: email,
      });
      res.json({ accountId: account.id });
    } catch (error: any) {
      console.error("Create Connect Account error:", error);
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/connect/create-account-link", async (req, res) => {
    try {
      const { accountId, refreshUrl, returnUrl } = req.body;
      const accountLink = await stripe.accountLinks.create({
        account: accountId,
        refresh_url: refreshUrl,
        return_url: returnUrl,
        type: 'account_onboarding',
      });
      res.json({ url: accountLink.url });
    } catch (error: any) {
      console.error("Create Account Link error:", error);
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/connect/create-login-link", async (req, res) => {
    try {
      const { accountId } = req.body;
      const loginLink = await stripe.accounts.createLoginLink(accountId);
      res.json({ url: loginLink.url });
    } catch (error: any) {
      console.error("Create Login Link error:", error);
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/connect/transfer", async (req, res) => {
    try {
      const { accountId, amount, description } = req.body;
      
      // Amount should be in cents
      const transfer = await stripe.transfers.create({
        amount: Math.round(amount * 100),
        currency: 'usd',
        destination: accountId,
        description: description || 'Payroll Payout',
      });
      
      res.json({ success: true, transfer: transfer.id });
    } catch (error: any) {
      console.error("Stripe Transfer error:", error);
      res.status(400).json({ error: error.message });
    }
  });

  app.get("/api/fetch-ical", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json({ error: "Missing url parameter" });
      }
      
      const response = await fetch(url);
      if (!response.ok) {
        return res.status(response.status).json({ error: "Failed to fetch iCal feed" });
      }
      
      const text = await response.text();
      res.set('Content-Type', 'text/calendar; charset=utf-8');
      res.send(text);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Internal server error while fetching iCal" });
    }
  });


  app.post("/api/booking-cancel", async (req, res) => {
    try {
      const { booking } = req.body;
      if (!booking || !booking.email) return res.status(400).json({ error: "Missing booking data" });

      const serviceName = booking.service || (booking.services ? booking.services.join(', ') : 'Appointment');
      const [year, month, day] = booking.date.split('-').map(Number);
      const [hour, minute] = booking.time.split(':').map(Number);

      const event: ics.EventAttributes = {
        title: `Canceled: ${serviceName} Appointment`,
        start: [year, month, day, hour, minute],
        duration: { hours: 1 },
        status: 'CANCELLED',
        method: 'CANCEL',
        organizer: { name: process.env.VITE_COMPANY_NAME || 'Admin', email: process.env.VITE_CONTACT_EMAIL || process.env.EMAIL_USER || 'noreply@platform' },
        uid: booking.calendarUid || undefined,
        attendees: [
          { name: booking.name, email: booking.email, rsvp: true, partstat: 'DECLINED', role: 'REQ-PARTICIPANT' }
        ]
      };

      const { error, value } = ics.createEvent(event);
      if (error) throw new Error(`Failed to generate calendar invite: ${error.message}`);

      if (calendarAuth) {
        const calendarId = process.env.VITE_CONTACT_EMAIL || process.env.EMAIL_USER;
        if (!calendarId) throw new Error("Calendar email not configured in environment");
        try {
          if (booking.googleCalendarEventId) {
            await calendar.events.delete({ calendarId, eventId: booking.googleCalendarEventId });
            console.log("Deleted calendar event by ID.");
          } else {
            // Fallback for legacy bookings: search and delete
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
        from: `"${process.env.VITE_COMPANY_NAME || 'Bookings'}" <${ownerEmail}>`,
        to: booking.email,
        cc: ownerEmail,
        subject: `Booking Canceled: ${serviceName}`,
        html: `
          <div style="font-family: sans-serif; max-w: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
            <h2 style="color: #ef4444;">Appointment Canceled</h2>
            <p>Hi ${booking.name},</p>
            <p>Your appointment for <strong>${serviceName}</strong> on ${booking.date} at ${booking.time} has been canceled.</p>
            <p>The attached calendar invite will automatically remove the event from your calendar.</p>
          </div>
        `,
        attachments: [
          {
            filename: 'cancel.ics',
            content: value as string,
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
  });

  app.post("/api/booking-reschedule", async (req, res) => {
    try {
      const { booking, proposer, message } = req.body;
      if (!booking || !booking.email) return res.status(400).json({ error: "Missing booking data" });
      const serviceName = booking.service || (booking.services ? booking.services.join(', ') : 'Appointment');

      const ownerEmail = process.env.SMTP_USER || process.env.EMAIL_USER;
      if (!ownerEmail) throw new Error("Email configuration missing in environment");

      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: ownerEmail,
          pass: process.env.SMTP_PASS || process.env.EMAIL_PASS
        }
      });

      const manageLink = booking.token ? `${req.headers.origin || process.env.VITE_APP_URL || 'http://localhost:5173'}/booking/manage?id=${booking.id}&token=${booking.token}` : '#';
      
      const toEmail = proposer === 'owner' ? booking.email : ownerEmail;
      const title = proposer === 'owner' ? `Reschedule Proposed by ${process.env.VITE_COMPANY_NAME || 'Business'}` : 'Reschedule Proposed by Customer';

      const mailOptions = {
        from: `"${process.env.VITE_COMPANY_NAME || 'Bookings'}" <${ownerEmail}>`,
        to: toEmail,
        subject: `Reschedule Request: ${serviceName}`,
        html: `
          <div style="font-family: sans-serif; max-w: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
            <h2 style="color: #f59e0b;">${title}</h2>
            <p>A new time has been proposed for <strong>${serviceName}</strong>.</p>
            <div style="background-color: #f8fafc; padding: 15px; border-radius: 8px; margin: 20px 0; color: #333;">
              <p style="margin: 0 0 10px 0;"><strong>Proposed Date:</strong> ${booking.date}</p>
              <p style="margin: 0 0 10px 0;"><strong>Proposed Time:</strong> ${booking.time}</p>
              ${message ? `<p style="margin: 0;"><strong>Note:</strong> "${message}"</p>` : ''}
            </div>
            ${proposer === 'owner' && booking.token ? `
              <a href="${manageLink}" style="display: inline-block; padding: 10px 20px; background-color: #f59e0b; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">Review Request</a>
            ` : ''}
            ${proposer === 'customer' ? `
              <p>Please log in to your dashboard to approve or deny this request.</p>
            ` : ''}
          </div>
        `
      };

      if ((process.env.SMTP_USER || process.env.EMAIL_USER) && (process.env.SMTP_PASS || process.env.EMAIL_PASS)) {
        await transporter.sendMail(mailOptions);
      }
      res.status(200).json({ success: true });
    } catch (err: any) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/contact", async (req, res) => {
    try {
      const { name, email, phone, message, subject } = req.body;

      // Validate inputs
      if (!name || (!email && !phone) || !message) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Determine the email user/pass from env
      const emailUser = process.env.EMAIL_USER;
      const emailPass = process.env.EMAIL_PASS;

      // Check if configured
      if (!emailUser || !emailPass) {
        console.error("Email configuration missing! Please configure EMAIL_USER and EMAIL_PASS in your environment.");
        return res.status(500).json({ 
          error: "Email server not configured. Please contact us directly. Email server is not configured."
        });
      }

      // Setup nodemailer transport
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: emailUser,
          pass: emailPass,
        },
      });
      
      console.log(`Sending email as ${emailUser}...`);

      // Send the email
      const recipients = [emailUser];
      if (process.env.NOTIFICATION_EMAIL && !recipients.includes(process.env.NOTIFICATION_EMAIL)) {
        recipients.push(process.env.NOTIFICATION_EMAIL);
      }
      const targetEmail = recipients.join(", ");

      await transporter.sendMail({
        from: `"${name}" <${emailUser}>`, // Use the authenticated email to avoid spam flags
        replyTo: email || emailUser,
        to: targetEmail, // Send to email addresses
        subject: `New Contact Form Message: ${subject || "General Inquiry"}`,
        text: `Name: ${name}\nEmail: ${email || 'N/A'}\nPhone: ${phone || 'N/A'}\n\nMessage:\n${message}`,
        html: `<p><strong>Name:</strong> ${name}</p>
               <p><strong>Email:</strong> ${email || 'N/A'}</p>
               <p><strong>Phone:</strong> ${phone || 'N/A'}</p>
               <p><strong>Subject:</strong> ${subject}</p>
               <br/>
               <p><strong>Message:</strong></p>
               <p>${message.replace(/\n/g, '<br/>')}</p>`,
      });

      return res.status(200).json({ success: true });
    } catch (error) {
      console.error("Failed to send email:", error);
      return res.status(500).json({ error: "Failed to send email" });
    }
  });

  app.post("/api/refund-order", async (req, res) => {
    try {
      const { paymentId } = req.body;
      if (!paymentId) return res.status(400).json({ error: "Missing paymentId" });
      
      const refund = await stripe.refunds.create({
        payment_intent: paymentId,
      });
      
      return res.status(200).json({ success: true, refund });
    } catch (error: any) {
      console.error("Refund error:", error);
      return res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/email-blast", async (req, res) => {
    try {
      const { subject, message, emails } = req.body;
      if (!subject || !message || !emails || !emails.length) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const emailUser = process.env.EMAIL_USER;
      const emailPass = process.env.EMAIL_PASS;
      if (!emailUser || !emailPass) {
        return res.status(500).json({ error: "Email credentials not configured" });
      }

      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: emailUser,
          pass: emailPass,
        },
      });

      // Send to all emails using bcc to keep addresses private from each other
      await transporter.sendMail({
        from: `"Business Core OS" <${emailUser}>`,
        to: emailUser, // Send to self
        bcc: emails,   // BCC everyone else
        subject: subject,
        text: message,
        html: `<p>${message.replace(/\n/g, '<br/>')}</p>`
      });

      return res.status(200).json({ success: true });
    } catch (error: any) {
      console.error("Email blast error:", error);
      return res.status(500).json({ error: error.message });
    }
  });

  // Import the Vercel serverless functions so they also work during local dev
  const inviteStaffHandler = (await import('./api-handlers/_invite-staff.ts')).default;
  const chatNotificationHandler = (await import('./api-handlers/_chat-notification.ts')).default;
  const chatSessionHandler = (await import('./api-handlers/_chat-session.ts')).default;
  const routerHandler = (await import('./api/router.ts')).default;
  const smsBlastHandler = (await import('./api-handlers/_sms-blast.ts')).default;
  const shippoHandler = (await import('./api-handlers/_shippo.ts')).default;
  const socialHandler = (await import('./api-handlers/_social.ts')).default;
  const smsWelcomeHandler = (await import('./api-handlers/_sms-welcome.ts')).default;
  const exchangeContactHandler = (await import('./api-handlers/_exchange-contact.ts')).default;
  const bookingRequestHandler = (await import('./api-handlers/_booking-request.ts')).default;
  const calendarFreebusyHandler = (await import('./api-handlers/_calendar-freebusy.ts')).default;
  const vcardHandler = (await import('./api-handlers/_vcard.ts')).default;
  const sendSmsHandler = (await import('./api-handlers/_send-sms.ts')).default;
  const crmEmailHandler = (await import('./api-handlers/_crm-email.ts')).default;
  const bookingEmailHandler = (await import('./api-handlers/_booking-email.ts')).default;
  const requestImplementationInvoiceHandler = (await import('./api-handlers/_request-implementation-invoice.ts')).default;
  const invoiceSendHandler = (await import('./api-handlers/_invoice-send.ts')).default;
  const contractSendHandler = (await import('./api-handlers/_contract-send.ts')).default;
  const videoSummarizeHandler = (await import('./api-handlers/_video-summarize.ts')).default;
  const aiAutomationHandler = (await import('./api-handlers/_ai-automation.ts')).default;
  const sitemapHandler = (await import('./api-handlers/_sitemap.ts')).default;

  app.all("/api/router", routerHandler);
  app.all("/api/sitemap", sitemapHandler);
  app.all("/api/_sitemap", sitemapHandler);
  app.get("/sitemap.xml", sitemapHandler);
  app.get("/robots.txt", (req, res) => {
    req.query.robots = 'true';
    return sitemapHandler(req, res);
  });

  app.all("/api/ai-automation", aiAutomationHandler);
  app.all("/api/_ai-automation", aiAutomationHandler);
  app.all("/api/chat-session", chatSessionHandler);
  app.all("/api/_chat-session", chatSessionHandler);
  app.post("/api/invite-staff", inviteStaffHandler);
  app.post("/api/chat-notification", chatNotificationHandler);
  app.post("/api/stripe-webhook", stripeWebhookHandler);
  app.post("/api/sms-blast", smsBlastHandler);
  app.post("/api/shippo", shippoHandler);
  app.get("/api/social/stats", socialHandler);
  app.post("/api/social/publish", socialHandler);
  app.post("/api/sms-welcome", smsWelcomeHandler);
  app.post("/api/exchange-contact", exchangeContactHandler);
  app.post("/api/booking-request", bookingRequestHandler);
  app.post("/api/calendar/freebusy", calendarFreebusyHandler);
  app.get("/api/vcard", vcardHandler);
  app.post("/api/send-sms", sendSmsHandler);
  app.post("/api/crm-email", crmEmailHandler);
  app.post("/api/_crm-email", crmEmailHandler);
  app.post("/api/booking-email", bookingEmailHandler);
  app.post("/api/_booking-email", bookingEmailHandler);
  app.post("/api/request-implementation-invoice", requestImplementationInvoiceHandler);
  app.post("/api/_request-implementation-invoice", requestImplementationInvoiceHandler);
  app.post("/api/invoice-send", invoiceSendHandler);
  app.post("/api/_invoice-send", invoiceSendHandler);
  app.post("/api/contract-send", contractSendHandler);
  app.post("/api/_contract-send", contractSendHandler);
  app.post("/api/video/summarize", videoSummarizeHandler);
  app.post("/api/_video-summarize", videoSummarizeHandler);

  // Static mount for Legal Document Generator App
  app.use('/legal-doc-app', express.static(path.join(process.cwd(), 'legal-doc-app')));

  // ─── Sitewide Prerender & Crawler Interceptor ──────────────────
  const { isCrawlerUserAgent, getSeoForPath, injectSeoIntoHtml, getBaseUrl } = await import('./src/utils/seoCatalog.ts');

  app.use(async (req, res, next) => {
    // Only intercept GET / HEAD requests for web pages (ignore /api, /assets, static media)
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path.startsWith('/api/') || req.path.startsWith('/assets/') || req.path.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|json|woff|woff2|wav|mp3|pdf)$/i)) {
      return next();
    }

    const isBot = isCrawlerUserAgent(req.headers['user-agent']) || req.query._escaped_fragment_ !== undefined || req.query.prerender === 'true';

    // If not a bot or requested via standard browser, proceed to static / Vite SPA
    if (!isBot) {
      return next();
    }

    try {
      const baseUrl = getBaseUrl();
      const distIndex = path.join(process.cwd(), 'dist', 'index.html');
      const rootIndex = path.join(process.cwd(), 'index.html');
      const templatePath = fs.existsSync(distIndex) ? distIndex : rootIndex;

      let html = fs.readFileSync(templatePath, 'utf-8');

      // Check if this is a dynamic product or blog route and query Firestore if available
      let dynamicData: any = undefined;
      if (req.path.startsWith('/store/') || req.path.startsWith('/blog/')) {
        try {
          const { getAdminDb } = await import('./api-handlers/utils/firebaseAdmin.js');
          const db = getAdminDb();
          if (db) {
            if (req.path.startsWith('/store/')) {
              const slugOrId = req.path.replace('/store/', '').replace(/\/+$/, '');
              let docSnap = await db.collection('items').doc(slugOrId).get().catch(() => null);
              if (!docSnap || !docSnap.exists) {
                const q = await db.collection('items').where('slug', '==', slugOrId).limit(1).get().catch(() => null);
                if (q && !q.empty) docSnap = q.docs[0];
              }
              if (docSnap && docSnap.exists) {
                const data = docSnap.data() || {};
                dynamicData = {
                  title: data.name || data.title,
                  description: data.description || `Buy ${data.name || 'product'} online.`,
                  image: data.image || data.imageUrl || data.photos?.[0],
                  ogType: 'product',
                  schema: {
                    '@context': 'https://schema.org',
                    '@type': 'Product',
                    name: data.name || data.title,
                    description: data.description,
                    offers: {
                      '@type': 'Offer',
                      price: (Number(data.price || 0) / 100).toFixed(2),
                      priceCurrency: 'USD',
                      availability: data.active !== false ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
                    },
                  },
                };
              }
            } else if (req.path.startsWith('/blog/')) {
              const slugOrId = req.path.replace('/blog/', '').replace(/\/+$/, '');
              let docSnap = await db.collection('posts').doc(slugOrId).get().catch(() => null);
              if (!docSnap || !docSnap.exists) {
                const q = await db.collection('posts').where('slug', '==', slugOrId).limit(1).get().catch(() => null);
                if (q && !q.empty) docSnap = q.docs[0];
              }
              if (docSnap && docSnap.exists) {
                const data = docSnap.data() || {};
                dynamicData = {
                  title: data.title,
                  description: data.excerpt || data.summary || data.description,
                  image: data.coverImage || data.image,
                  ogType: 'article',
                  schema: {
                    '@context': 'https://schema.org',
                    '@type': 'BlogPosting',
                    headline: data.title,
                    description: data.excerpt || data.summary,
                    datePublished: data.createdAt || data.date,
                  },
                };
              }
            }
          }
        } catch (dynErr) {
          console.warn('[Prerender Server] Dynamic metadata fetch warning:', dynErr);
        }
      }

      const seo = getSeoForPath(req.path, dynamicData);
      const renderedHtml = injectSeoIntoHtml(html, seo, baseUrl);

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('X-Prerendered-By', 'BusinessCoreOS-BotEngine');
      return res.status(200).send(renderedHtml);
    } catch (err: any) {
      console.error('[Prerender Server] Error rendering bot HTML:', err);
      return next();
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, {
      setHeaders: (res, filePath) => {
        const isHtml = filePath.endsWith('.html');
        const isSw = filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js');
        const isMeta = filePath.endsWith('manifest.webmanifest') || filePath.endsWith('version.json') || filePath.endsWith('sitemap.xml') || filePath.endsWith('robots.txt');
        if (isHtml || isSw || isMeta) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        } else if (filePath.includes(path.sep + 'assets' + path.sep) || filePath.includes('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    }));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/assets/') || req.path.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|json|woff|woff2)$/i)) {
        return res.status(404).send('Asset not found');
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
