# Project Configuration & Secrets Checklist (Developer Reference)

**Provider:** 71 / Seventy One Services LLC  
**Provider Email:** seventyone071@gmail.com | **Phone:** +1 (971) 771-1710  
**Headquarters / Studio:** 60 Franklin Street, East Orange, NJ 07017  
**Official Website:** https://www.Seventy1.net  

Use this document to track all API keys, service accounts, and environment variables needed to configure, deploy, and maintain an instance of Business Core OS or custom 71 web application.

---

## 1. Firebase / Google Cloud Credentials (100% In-House Private Data Vault)
*These service accounts power backend database interactions, Google Calendar 2-way sync, and Google Chat notifications.*

- **Main Database / Backend Service Account**
  - **File:** `api/firebase-service-account.json` (Keep secure, do not commit!)
  - **Email:** `[YOUR-SERVICE-ACCOUNT-EMAIL]@gserviceaccount.com`
  - **Purpose:** Used for backend database scripts, order verification, and Google Sheets syncing.

- **Google Calendar Sync Service Account**
  - **File:** `api/firebase-service-account.json`
  - **Email:** `[CALENDAR-SYNC-EMAIL]@gserviceaccount.com`
  - **Purpose:** Used for booking appointments and inserting events into the personal Google Calendar.
  - **Setup Note:** Share the personal Google Calendar with this email address and grant "Make changes to events" permissions.

- **Google Chat Notifications Service Account**
  - **File:** `api/firebase-service-account.json`
  - **Email:** `[CHAT-BOT-EMAIL]@gserviceaccount.com`
  - **Purpose:** Used for sending live chat and lead notifications to the Google Workspace Chat Space.
  - **Setup Note:** Invite this email address into the Google Chat space where alerts should be received.

---

## 2. Environment Variables (.env)
*These go in the `.env` file at the root of the project and in the Hosting Environment Variables dashboard (e.g., Vercel / Firebase App Hosting).*

```env
# ----------------------------------------------------
# 📧 1. EMAIL AUTOMATION (Powers: Contact Forms, Booking Receipts, CRM Invoices)
# ----------------------------------------------------
EMAIL_USER="your.business.email@gmail.com"
EMAIL_PASS="your_16_character_app_password"
NOTIFICATION_EMAIL="your.business.email@gmail.com"
SMTP_USER="your.business.email@gmail.com"
SMTP_PASS="your_16_character_app_password"

# ----------------------------------------------------
# 🌐 2. WEBSITE ROUTING (Powers: Email links, Auth redirects)
# ----------------------------------------------------
DASHBOARD_URL="https://yourdomain.com/dashboard"
SITE_DOMAIN="yourdomain.com"
SITE_NAME="Your Business Name"
VITE_CONTACT_EMAIL="your.business.email@gmail.com"

# ----------------------------------------------------
# 🤖 3. AI CHATBOTS & NATURAL LANGUAGE MANAGEMENT
# ----------------------------------------------------
GEMINI_API_KEY="AIzaSy...your_gemini_key"

# ----------------------------------------------------
# 💳 4. STRIPE (Powers: Store checkouts, Subscriptions, Tap to Pay)
# ----------------------------------------------------
VITE_STRIPE_PUBLISHABLE_KEY="pk_live_...your_publishable_key"
STRIPE_SECRET_KEY="sk_live_...your_secret_key"
STRIPE_WEBHOOK_SECRET="whsec_...your_webhook_signing_secret"

# ----------------------------------------------------
# 🗺️ 5. GOOGLE MAPS (Powers: Delivery Autocomplete, Route mapping)
# ----------------------------------------------------
VITE_GOOGLE_MAPS_API_KEY="AIzaSy...your_google_maps_key"

# ----------------------------------------------------
# 📦 6. SHIPPO (Powers: Dynamic Shipping Labels, Carrier Rates)
# ----------------------------------------------------
SHIPPO_API_KEY="shippo_live_...your_shippo_key"

# ----------------------------------------------------
# 📱 7. SMS GATEWAY (Powers: Card exchange greetings, 2-way chat SMS, Blasts)
# ----------------------------------------------------
SMS_GATEWAY_URL="https://api.sms-gate.app/3rdparty/v1/message"
SMS_GATEWAY_USER="your_sms_username"
SMS_GATEWAY_PASS="your_sms_password"

# ----------------------------------------------------
# 📢 8. SOCIAL MEDIA (Powers: Facebook, Instagram, Twitter X, YouTube)
# ----------------------------------------------------
FACEBOOK_ACCESS_TOKEN="your_facebook_page_access_token"
FACEBOOK_PAGE_ID="your_facebook_page_id"
INSTAGRAM_ACCOUNT_ID="your_instagram_business_account_id"
TWITTER_BEARER_TOKEN="your_twitter_bearer_token"
YOUTUBE_API_KEY="your_youtube_api_key"
```

---

## 3. Firebase Client Config (`src/siteConfig.ts`)
*These values go inside `src/siteConfig.ts` under the `firebase:` block.*

- `apiKey`: `[FIREBASE_API_KEY]`
- `authDomain`: `[PROJECT_ID].firebaseapp.com`
- `projectId`: `[PROJECT_ID]`
- `storageBucket`: `[PROJECT_ID].firebasestorage.app`
- `messagingSenderId`: `[MESSAGING_SENDER_ID]`
- `appId`: `[FIREBASE_APP_ID]`
- `measurementId`: `[GOOGLE_ANALYTICS_ID]`

---

## 4. Third-Party Integrations & Hardware Setup

### Stripe (Payments & Tap to Pay on Phone)
- **Publishable Key:** `pk_live_[KEY]`
- **Secret Key:** `sk_live_[KEY]` (Keep secure on server only!)
- **Webhook Secret:** `whsec_[KEY]`
- **Webhook Endpoint:** `https://[CLIENT_DOMAIN]/api/webhooks/stripe`
- **Tap to Pay on Phone:** Enabled under Stripe Dashboard > Terminal > Mobile Readers (supports iPhone and Android contactless payments with zero hardware terminal rental fees).

### Square (Point of Sale Hardware Integration)
- **Application ID:** `sq0idp-[KEY]`
- **Setup Note:** Add your production domain to the "Web Callback URLs" in the Square Developer Dashboard if pairing Square hardware terminals or Square POS apps.

### Smart Business Card & Contact Exchange
- **Physical NFC Card:** Encoded with `https://[CLIENT_DOMAIN]/card` (or client custom slug).
- **Contact Exchange Endpoint:** `api/_exchange-contact.ts` (captures visitor details directly into `pos_customers` in Firestore).
- **Automated Delivery:** Sends instant vCard file (`api/vcard.ts`) via email and greeting SMS via SMS Gateway.

### Shippo Shipping Labels & Postage
- **Live API Token:** `shippo_live_[KEY]`
- **Setup Note:** Powers the live postage calculator and automated label generation in the Orders / Fulfillment dashboard.

### Google Sheets Sync
- **Target Spreadsheet ID:** `[SPREADSHEET_ID_FROM_URL]`
- **Setup Note:** Share the Google Sheet as "Editor" with the Main Database Service Account email.

### Google Calendar Sync
- **Target Calendar ID:** `[CLIENT_PERSONAL_EMAIL]`
- **Configuration:** Set this value in Admin Dashboard -> Settings -> Business Hours.

---

## Developer Deployment & Handover Steps:
1. **Firebase Provisioning:** Create a dedicated Firebase project for the client. Enable Firestore, Authentication, and Storage.
2. **Service Account Key:** Generate the Service Account JSON key from Firebase > Project Settings > Service Accounts and save to `api/firebase-service-account.json`.
3. **Environment Sync:** Copy `.env.example` to `.env` and fill all production keys. Mirror all variables in Vercel or your hosting environment.
4. **Client Config Sync:** Update `src/siteConfig.ts` with brand name, contact info, and client Firebase configuration.
5. **Stripe Setup:** Configure client's Stripe live keys, activate Tap to Pay on Phone, and register the webhook URL.
6. **Email / SMS Routing:** Set up Google Workspace 16-character App Password for SMTP and configure SMS Gateway credentials.
7. **Google Workspace Sync:** Share Google Calendar and Google Sheets with the service account email.
8. **Smart Card Testing:** Test NFC/QR card tap, submit test lead, verify 2-way contact exchange, vCard delivery, and CRM entry.
9. **Verification:** Run `npm run build` to confirm zero TypeScript or bundling errors.
10. **Handoff:** Deliver Master Credentials & Secrets document to client, confirming 100% sovereign data ownership.
