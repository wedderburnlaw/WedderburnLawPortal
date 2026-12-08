# Client Onboarding: Configuration & Secrets Checklist

**Provider:** 71 / Seventy One Services LLC  
**Provider Email:** admin@seventy1.net | **Phone:** +1 (971) 771-1710  
**Headquarters / Studio:** 60 Franklin Street, East Orange, NJ 07017  
**Official Website:** https://www.Seventy1.net  

Use this document when onboarding a new client to track and verify all API keys, service accounts, and environment variables needed to deploy their dedicated instance of Business Core OS.

---

## 1. Firebase / Google Cloud Credentials (100% In-House Private Vault)
*These service accounts power backend database interactions, Google Calendar 2-way sync, and Google Chat notifications.*

- **Main Database / Backend Service Account**
  - **File:** `api/firebase-service-account.json` (Keep secure, do not commit publicly!)
  - **Email:** `[YOUR-SERVICE-ACCOUNT-EMAIL]@gserviceaccount.com`
  - **Purpose:** Used for backend database scripts, order verification, and Google Sheets syncing.

- **Google Calendar Sync Service Account**
  - **File:** `api/firebase-service-account.json`
  - **Email:** `[CALENDAR-SYNC-EMAIL]@gserviceaccount.com`
  - **Purpose:** Used for booking appointments and inserting events into the client's personal Google Calendar. 
  - **Setup Note:** The client MUST share their personal Google Calendar with this email address and grant "Make changes to events" permissions.

- **Google Chat Notifications Service Account**
  - **File:** `api/firebase-service-account.json`
  - **Email:** `[CHAT-BOT-EMAIL]@gserviceaccount.com`
  - **Purpose:** Used for sending live chat and new lead notifications to the client's Google Workspace Chat Space.
  - **Setup Note:** The client MUST invite this email address into their Google Chat space where they want to receive alerts.

---

## 2. Environment Variables (.env)
*These go in the `.env` file at the root of the project and in the Hosting Environment Variables dashboard.*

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

## 4. Third-Party Integrations & Hardware

### Stripe (Payments & Tap to Pay)
- **Publishable Key:** `pk_live_[KEY]`
- **Secret Key:** `sk_live_[KEY]` (Keep secure on server only!)
- **Webhook Secret:** `whsec_[KEY]`
- **Tap to Pay on Phone:** Enabled in Stripe Dashboard under Mobile Readers.

### Square (Point of Sale Hardware Integration)
- **Application ID:** `sq0idp-[KEY]`
- **Setup Note:** Add your production domain to the "Web Callback URLs" in the Square Developer Dashboard.

### Shippo Shipping Labels & Postage
- **Live API Token:** `shippo_live_[KEY]`

### Google Sheets Sync
- **Target Spreadsheet ID:** `[SPREADSHEET_ID_FROM_URL]`
- **Setup Note:** Share the Google Sheet as "Editor" with the Main Database Service Account email.

### Google Calendar Sync
- **Target Calendar ID:** `[CLIENT_PERSONAL_EMAIL]`
- **Configuration:** Set this value in Admin Dashboard -> Settings -> Business Hours.

---

## Onboarding Steps for New Clients:
1. Create a dedicated Firebase project for the client.
2. Generate the Service Account JSON file from Firebase > Project Settings > Service Accounts and save to `api/firebase-service-account.json`.
3. Configure the `.env` variables and `src/siteConfig.ts` Firebase block with the client's configuration.
4. Set up their Stripe account, retrieve keys, and configure the webhook listener.
5. Set up Square Application ID if hardware card reader terminal is paired.
6. Create a Google App Password for SMTP `EMAIL_PASS`.
7. Share Google Calendar and Google Sheets with the service account email.
8. Configure Smart Business Card URL on NFC card hardware and test 2-way contact exchange.
9. Deliver Master Credentials document to the business owner and confirm 100% sovereign data ownership.

---

## 💻 System Recommendations
* **Dedicated Google Account:** Highly recommended for your business to manage Calendar sync, Analytics, and secure login.
* **Access Anywhere:** Manage your dashboard from any desktop computer, laptop, tablet, or smartphone.
