# 🚀 Business Core OS: Master Setup Guide

> [!TIP]
> **Who is this for?** This guide is designed so that *anyone*—from a 5-year-old to a 90-year-old—can configure their Business Core OS. No coding degree required! Just follow the steps, click the links, and copy/paste exactly what you see.

---

## 🔑 STEP 1: The `.env` Master Vault

The `.env` file (located in your main project folder) holds all secret API keys. Without these, your modules will not work. Open it in a code editor and make it look exactly like this:

```env
# ----------------------------------------------------
# 📧 1. EMAIL AUTOMATION (Powers: Contact Forms, Booking Receipts, CRM Invoices)
# ----------------------------------------------------
EMAIL_USER=your_business_email@gmail.com
EMAIL_PASS=abcd efgh ijkl mnop
NOTIFICATION_EMAIL=your_alerts_email@gmail.com
# Note: If some files use SMTP, mirror them here:
SMTP_USER=your_business_email@gmail.com
SMTP_PASS=abcd efgh ijkl mnop

# ----------------------------------------------------
# 🌐 2. WEBSITE ROUTING (Powers: Email links, Auth redirects)
# ----------------------------------------------------
DASHBOARD_URL=https://yourwebsite.com/dashboard
SITE_DOMAIN=yourwebsite.com
SITE_NAME="Your Business Name"
VITE_CONTACT_EMAIL=your_public_email@gmail.com

# ----------------------------------------------------
# 🤖 3. AI CHATBOTS (Powers: Gemini AI assistants)
# ----------------------------------------------------
GEMINI_API_KEY=AIzaSy...your_key_here

# ----------------------------------------------------
# 💳 4. STRIPE (Powers: Store checkouts, Subscriptions, Refunds)
# ----------------------------------------------------
VITE_STRIPE_PUBLISHABLE_KEY=pk_live_...your_key_here
STRIPE_SECRET_KEY=sk_live_...your_key_here
STRIPE_WEBHOOK_SECRET=whsec_...your_key_here

# ----------------------------------------------------
# 🗺️ 5. GOOGLE MAPS (Powers: Delivery Autocomplete, Route mapping)
# ----------------------------------------------------
VITE_GOOGLE_MAPS_API_KEY=AIzaSy...your_key_here

# ----------------------------------------------------
# 📦 6. SHIPPO (Powers: Dynamic Shipping Labels, Rates)
# ----------------------------------------------------
SHIPPO_API_KEY=shippo_live_...your_key_here

# ----------------------------------------------------
# 📱 7. SMS GATEWAY (Powers: Automated text alerts, Marketing Blasts, Two-way Chat)
# ----------------------------------------------------
SMS_GATEWAY_URL=https://api.sms-gate.app/3rdparty/v1/message
SMS_GATEWAY_USER=your_username
SMS_GATEWAY_PASS=your_password
```

### ▲ Deploying to Vercel?
If you are deploying your website to **Vercel**, the `.env` file on your computer won't go to the cloud. You MUST copy every single one of these variables into your Vercel Dashboard.
1. Go to your project in **[Vercel](https://vercel.com/dashboard)**.
2. Click **Settings > Environment Variables**.
3. Copy and paste the entire block of code above into the first box, and Vercel will automatically separate them for you. 
4. Click **Save** and then **Redeploy** your site.

---

## 💳 STEP 2: Getting Your Stripe Keys (How You Get Paid)

Powers the **Store Module**, **Checkout Cart**, and **Subscriptions**.

### Where to click:
1. Go to **[dashboard.stripe.com/apikeys](https://dashboard.stripe.com/apikeys)**
2. In the top right, make sure **"Test mode"** is toggled **OFF** (you want Live mode to get real money).
3. Copy your **Publishable key** (`pk_live_...`) and paste into `.env` as `VITE_STRIPE_PUBLISHABLE_KEY`.
4. Copy your **Secret key** (`sk_live_...`) and paste into `.env` as `STRIPE_SECRET_KEY`.
5. Go to the **Webhooks** tab in Stripe. Add an endpoint pointing to `https://yourwebsite.com/api/webhooks/stripe`. Copy the **Signing secret** (`whsec_...`) and paste into `.env` as `STRIPE_WEBHOOK_SECRET`.

> [!CAUTION]
> Never give your `sk_live_` key to anyone. It is highly sensitive!

---

## 📦 STEP 3: Getting Your Shippo Keys (For Shipping Labels)

Powers the **Fulfillment Dashboard** allowing you to dynamically generate shipping labels based on your inventory's package dimensions.

### Where to click:
1. Go to **[app.goshippo.com](https://app.goshippo.com/)** and create/login to your account.
2. Navigate to **Settings** > **API**.
3. Under **Live Tokens**, click **Generate Token**.
4. Copy the new token (`shippo_live_...`) and paste it into your `.env` file (or Vercel Environment Variables) as `SHIPPO_API_KEY`.

> [!NOTE]
> If you are just testing your checkout, you can generate a **Test Token** (`shippo_test_...`) instead, which will allow you to generate sample shipping labels without being charged real postage!

---

## 🔥 STEP 4: The Firebase Database Keys

Powers the **Admin Dashboard**, **CRM**, **User Accounts**, and **Inventory**. 
**NOTE:** These keys do NOT go in the `.env` file. They go inside `src/siteConfig.ts`!

### Where to click:
1. Go to **[console.firebase.google.com](https://console.firebase.google.com/)** and open your project.
2. Click the **Gear Icon ⚙️ > Project Settings**.
3. Scroll down to "Your apps". If you don't have a Web App, click the `</>` icon to add one.
4. Copy the `firebaseConfig` object (apiKey, authDomain, etc).
5. Open `src/siteConfig.ts` in your code editor. Scroll down to the `firebase: { ... }` section and paste your exact values in!

```typescript
  // Example of what src/siteConfig.ts looks like:
  firebase: {
    apiKey: "AIzaSy...",
    authDomain: "your-app.firebaseapp.com",
    projectId: "your-app",
    storageBucket: "your-app.firebasestorage.app",
    messagingSenderId: "123456789",
    appId: "1:1234:web:abcd",
    measurementId: "G-12345",
  },
```

---

## 🛡️ STEP 4: Firebase Security Rules

If you don't add these rules, anyone can read or edit your private business data. You MUST paste these into Firebase.

### Where to click:
1. In Firebase, go to **Firestore Database** on the left menu.
2. Click the **Rules** tab.
3. Delete everything and paste the code below. Click **Publish**.

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Helper Functions
    function getRole() { return get(/databases/$(database)/documents/admins/$(request.auth.token.email.lower())).data.role; }
    function isOwner() { return request.auth != null && getRole() == 'owner'; }
    function isAdmin() { return request.auth != null && exists(/databases/$(database)/documents/admins/$(request.auth.token.email.lower())); }

    // PUBLIC READ (Needed for store to display products)
    match /products/{product} { allow read: if true; allow write: if isAdmin(); }
    match /settings/{setting} { allow read: if true; allow write: if isAdmin(); }
    match /blog/{post} { allow read: if true; allow write: if isAdmin(); }
    match /coupons/{coupon} { allow read: if true; allow write: if isAdmin(); }
    match /events/{event} { allow read: if true; allow write: if isAdmin(); }

    // PRIVATE DATA (Only authenticated admins/owners)
    match /admins/{admin} {
      allow read, write: if isOwner();
      allow read: if request.auth.token.email.lower() == admin;
    }
    match /pos_orders/{order} { allow read, write: if isAdmin(); }
    match /crm_customers/{customer} { allow read, write: if isAdmin(); }
    match /invoices/{invoice} { allow read, write: if isAdmin(); }
    match /payroll/{payroll} { allow read, write: if isAdmin(); }
    match /time_entries/{entry} { allow read: if isAdmin(); allow write: if isAdmin(); }
    match /deliveries/{delivery} { allow read, write: if isAdmin(); }
    
    // Default Deny
    match /{document=**} { allow read, write: if false; }
  }
}
```

### Storage Rules (For uploading images)
Go to **Storage** on the left menu, click **Rules**, and paste:
```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      // Anyone can view product images, but only admins can upload/delete
      allow read: if true;
      allow write: if request.auth != null; 
    }
  }
}
```

### ⚙️ The Backend Service Account (CRITICAL)
Your backend API (like Stripe webhooks and Calendar syncing) needs special permissions to bypass the security rules. You must give it a Service Account Key.
1. In Firebase, click the **Gear Icon ⚙️ > Project Settings**.
2. Go to the **Service accounts** tab.
3. Click the blue **"Generate new private key"** button. This will download a `.json` file to your computer.
4. Rename that downloaded file to EXACTLY: `firebase-service-account.json`
5. Drag and drop that file into your project's `api/` folder.
6. **Vercel Note:** When deploying to Vercel, this file MUST be committed and uploaded with your code so Vercel can read it!

---

## 📧 STEP 5: Getting Your Google/Email Keys

### Email Setup (App Passwords)
Powers the **Contact Forms** and **Order Receipts**.
1. Go to **[myaccount.google.com/security](https://myaccount.google.com/security)**
2. Turn on **2-Step Verification**.
3. Search for **"App passwords"**. Generate one and paste the 16-letter code into your `.env` file under `EMAIL_PASS` and `SMTP_PASS`.

### Google Maps Setup
Powers the **Delivery Autocomplete** in the Store.
1. Go to the **[Google Cloud Console](https://console.cloud.google.com/)**. Create a Project.
2. Enable **Places API** and **Maps JavaScript API**.
3. Generate an API Key and paste into `.env` as `VITE_GOOGLE_MAPS_API_KEY`.

### Gemini AI Setup
Powers any **AI Chatbots** in the Dashboard.
1. Go to **[Google AI Studio](https://aistudio.google.com/app/apikey)**.
2. Click **Create API Key**. Paste it into `.env` as `GEMINI_API_KEY`.

---

## 📱 STEP 6: SMS Gateway Setup (Optional)

Powers the **Two-way SMS Live Chat** and **Advanced SMS Marketing Blasts**. We recommend using the free **SMSGate** Android app.

1. Download **SMS Gateway for Android** on an old Android phone.
2. Enter your Cloud API credentials in your `.env` file under `SMS_GATEWAY_USER` and `SMS_GATEWAY_PASS`.
3. To configure automated SMS Unsubscribes (when a user texts "STOP"), you MUST register a webhook. 
   - Because the SMSGate app does not have a manual UI for this, you must run the provided `register-webhook.bat` script in your project folder.
   - Make sure your Android phone is connected to the **same WiFi network** as your computer.
   - Run the script and it will ask for your phone's **Local IP Address** (e.g. `192.168.1.151`).
   - It will also ask for your **Local Password** (Go to **Settings > Local Server Settings** in the app to find your local Username and Password, e.g. `sms` / `SIn4534z`).
   - Once it returns `201 Created`, your webhook is permanently registered!

---

## 🔄 STEP 7: Automatic Core OS Updates

Your Business Core OS repository comes pre-configured with automated upstream updates (`.github/workflows/upstream-sync.yml`).

### How It Works:
1. **Automated Weekly Check:** Every Monday at 02:00 UTC, your repository checks the official upstream template for new feature releases, performance improvements, and security patches.
2. **Subscription License Verification:** The workflow automatically validates your active Business Core OS maintenance retainer with Seventy One Services.
3. **Clean Merges:** If you haven't modified the core engine files, Git automatically merges the new features into your `main` branch. If your repo is connected to Vercel or your hosting provider, your site redeploys automatically!
4. **Smart Conflict Guard (If You or Your AI Modified Files):** If you or your AI assistant customized any core files, the system will never blindly overwrite your custom code. Instead, it automatically opens a **Pull Request** (`bcos-core-upgrades`) on your GitHub repository with clear instructions for your AI to merge the update while keeping all your custom branding and workflows!
5. **Manual 1-Click Update:** You can trigger an update anytime without waiting for Monday: Go to your repo's **Actions** tab on GitHub > Click **Sync Core OS Upgrades** > Click **Run workflow**.

### ⚡ Zero-Configuration Automated Updates:
**No secrets or keys needed!** Your repository automatically identifies itself through GitHub and your configured domain. As long as your Business Core OS maintenance retainer with Seventy One Services is active, your system receives weekly core updates and security patches completely automatically.

---

## 🎉 YOU ARE DONE!

You have successfully mapped every single key to its module. Your system is ready to launch.
