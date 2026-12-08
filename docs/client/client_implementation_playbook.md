# Personal-Hub / Business Core OS — Deep Technical Implementation & Operational SOP

**Document Version:** 9.0  
**Target Codebase:** `c:\Users\71\antigravity\Personal-Hub`  
**Provider & Author:** 71 / Seventy One Services LLC  
**Primary Contact:** admin@seventy1.net | +1 (971) 771-1710  
**Studio Location:** 60 Franklin Street, East Orange, NJ 07017  
**Official Website:** https://www.Seventy1.net  
**System Framework:** React 19 + TypeScript + Vite + TailwindCSS + Firebase v12 + Express Serverless (`api/router.ts`) + Stripe Connect + Square Terminal / Tap to Pay + Shippo API + Google Calendar API  
**Document Purpose:** Exhaustive, Codebase-Exact Standard Operating Procedure (SOP) for Provisioning, Configuring, Deploying, and Maintaining this exact Application for a Client.

---

## 📖 Table of Contents
1. [Architecture & Codebase Overview](#1-architecture--codebase-overview)
2. [Master API Keys & Credentials Acquisition Guide](#2-master-api-keys--credentials-acquisition-guide)
3. [Phase 1: Discovery & Client Asset Onboarding](#phase-1-discovery--client-asset-onboarding)
4. [Phase 2: Firebase Cloud Infrastructure Setup & Hardened Rules](#phase-2-firebase-cloud-infrastructure-setup--hardened-rules)
5. [Phase 3: Production Hosting & Domain Routing](#phase-3-production-hosting--domain-routing)
6. [Phase 4: Codebase Customization (`src/siteConfig.ts` & Smart Cards)](#phase-4-codebase-customization-srcsiteconfigts--smart-cards)
7. [Phase 5: Payment Gateways, Tap to Pay & POS Hardware Pairing](#phase-5-payment-gateways-tap-to-pay--pos-hardware-pairing)
8. [Phase 6: Complete Step-by-Step Module Configuration (All 25 Modules)](#phase-6-complete-step-by-step-module-configuration-all-25-modules)
9. [Phase 7: Role-Based Access Control (RBAC) & Sovereign Vault Security](#phase-7-role-based-access-control-rbac--sovereign-vault-security)
10. [Phase 8: AI-Assisted Natural Language Management Suite](#phase-8-ai-assisted-natural-language-management-suite)
11. [Phase 9: Comprehensive Pre-Launch Testing & QA Audit](#phase-9-comprehensive-pre-launch-testing--qa-audit)
12. [Phase 10: Client Handover & Optional Care Plan Activation](#phase-10-client-handover--optional-care-plan-activation)

---

## 1. Architecture & Codebase Overview

### 1.1 Directory Layout
* `src/siteConfig.ts`: Central application configuration (Business Name, Address, Phone, Support Email, Theme Hex Colors, Logo Base64, Client Firebase Config, Enabled Modules map).
* `src/utils/firebase.ts`: Firebase Web SDK v12 initialization (`auth`, `db`, `storage`).
* `src/hooks/useAdminAuth.ts`: Master authentication hook resolving `adminRole` ('owner' or custom `CustomRole`) and permissions map.
* `src/pages/Dashboard.tsx`: Central administrative shell managing sidebar navigation, active module lazy rendering, and header alerts.
* `src/modules/dashboard/*`: 25 modular dashboard React components.
* `src/pages/BusinessCard.tsx`: Smart Business Card with NFC hardware detection, vCard download, and 2-way contact exchange modal.
* `api/router.ts`: Express serverless API router mapping incoming requests at `/api/:path*` to serverless function modules in `api/*`.
* `api/_exchange-contact.ts`: Frictionless 2-way contact exchange endpoint saving leads to `/pos_customers` and triggering automated SMS & email vCard.
* `firestore.rules`: Security rules enforcing user authentication and role-based access control across all collection namespaces.

### 1.2 Consolidated Groupings & Dependency Hierarchy
* **Group 1: Foundations & Architecture (Mandatory Core)**
  1. *Discovery, Needs Analysis, Digital Asset Intake & Brand Integration* ($195.00 entry baseline)
  2. *Sovereign Cloud Data Infrastructure & Server Configuration* ($75.00) — Dedicated Firebase project, hardened rules, domain registrar DNS routing, SSL provisioning, and serverless edge deployment. **Mandatory prerequisite for all operational data modules.**
* **Group 2: Operational Business Modules (8 Add-On Modules)**
  * CRM & Customer Portal Module ($250.00) — *Prerequisite for Booking, Dispatch, Subscriptions & Marketing*
  * POS, Financial & Unified Payments Module ($200.00) — *Requires Sovereign Cloud Data Infrastructure*
  * Inventory & Fulfillment Module ($200.00) — *Requires Sovereign Cloud Data Infrastructure*
  * Booking & Event Management Module ($150.00) — *Requires Sovereign Cloud Data Infrastructure + Requires CRM*
  * Driver Dispatch & Delivery Module ($200.00) — *Requires Sovereign Cloud Data Infrastructure + Requires CRM*
  * Employee Timeclock & Payroll Module ($125.00) — *Requires Sovereign Cloud Data Infrastructure*
  * Subscriptions & Recurring Revenue Module ($150.00) — *Requires Sovereign Cloud Data Infrastructure + Requires CRM*
  * Marketing Automation (Email/SMS/Chat) Module ($125.00) — *Requires Sovereign Cloud Data Infrastructure + Requires CRM*

### 1.3 12-API Client Onboarding Diagnostic Suite
Every external integration specified in the checklist is tested live in **Dashboard $\rightarrow$ Settings $\rightarrow$ System & API Configuration Diagnostics**:
1. Firebase Admin & Firestore (`FIREBASE_SERVICE_ACCOUNT`)
2. Stripe Payments & Webhooks (`STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLISHABLE_KEY`)
3. Shippo Shipping & Postage (`SHIPPO_API_KEY`)
4. Google Maps & Distance Matrix (`VITE_GOOGLE_MAPS_API_KEY`)
5. Google Calendar 2-Way Sync (`GOOGLE_CALENDAR_ID` + service account calendar auth)
6. Google Sheets Automated Data Sync (`GOOGLE_SHEETS_SPREADSHEET_ID` + service account)
7. Google Workspace Chat Bot & Space Alerts (`api/firebase-service-account.json`)
8. Private SMTP Email Delivery Gateway (`EMAIL_USER`, `EMAIL_PASS`)
9. SMS Notification Gateway (`SMS_GATEWAY_URL`, `SMS_GATEWAY_USER`, `SMS_GATEWAY_PASS` for SMSGate Android)
10. Google Gemini AI Assistant (`GEMINI_API_KEY`)
11. Social Media Multi-Platform Publishing (`YOUTUBE_API_KEY`, `TWITTER_BEARER_TOKEN`, `FACEBOOK_ACCESS_TOKEN`)
12. Square Point of Sale (`SQUARE_APP_ID` / `VITE_SQUARE_APP_ID` for optional tap-to-pay)

---

## 2. Master API Keys & Credentials Acquisition Guide

Every API key, secret token, and credentials file required by Personal-Hub is listed below with step-by-step acquisition instructions and its exact Environment Variable key name.

### 🔑 1. Firebase Web SDK API Key (`VITE_FIREBASE_API_KEY`)
* **How to acquire:** Firebase Console $\rightarrow$ Project Settings $\rightarrow$ General tab $\rightarrow$ "Your apps" $\rightarrow$ Web App (`</>`).
* **Variable Key:** `VITE_FIREBASE_API_KEY` (also placed in `src/siteConfig.ts` under `firebase.apiKey`).

### 🔑 2. Firebase Auth Domain (`VITE_FIREBASE_AUTH_DOMAIN`)
* **How to acquire:** Firebase Console $\rightarrow$ Project Settings $\rightarrow$ General tab $\rightarrow$ `authDomain`.
* **Variable Key:** `VITE_FIREBASE_AUTH_DOMAIN` (also in `src/siteConfig.ts`).

### 🔑 3. Firebase Project ID (`VITE_FIREBASE_PROJECT_ID`)
* **How to acquire:** Firebase Console $\rightarrow$ Project Settings $\rightarrow$ General tab $\rightarrow$ `projectId`.
* **Variable Key:** `VITE_FIREBASE_PROJECT_ID` (also in `src/siteConfig.ts`).

### 🔑 4. Firebase Admin SDK Service Account (`FIREBASE_SERVICE_ACCOUNT`)
* **How to acquire:** Firebase Console $\rightarrow$ Project Settings $\rightarrow$ **Service Accounts** tab $\rightarrow$ Click **"Generate New Private Key"**. Save `.json` file to `api/firebase-service-account.json` or inject as a single-line unbroken JSON string into environment variables.
* **Variable Key:** `FIREBASE_SERVICE_ACCOUNT`

### 🔑 5. Stripe Publishable Key (`VITE_STRIPE_PUBLISHABLE_KEY`) & Secret Key (`STRIPE_SECRET_KEY`)
* **How to acquire:** Log into client's [dashboard.stripe.com](https://dashboard.stripe.com) $\rightarrow$ Developers $\rightarrow$ API Keys tab $\rightarrow$ Copy Publishable Key (`pk_live_...`) and Secret Key (`sk_live_...`).
* **Variable Keys:** `VITE_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`

### 🔑 6. Stripe Webhook Secret (`STRIPE_WEBHOOK_SECRET`)
* **How to acquire:** Stripe Dashboard $\rightarrow$ Developers $\rightarrow$ Webhooks tab $\rightarrow$ Add Endpoint `https://clientdomain.com/api/router?path=stripe-webhook`. Listen for `payment_intent.succeeded`, `checkout.session.completed`, `invoice.paid`, `customer.subscription.created/deleted`. Copy Signing Secret (`whsec_...`).
* **Variable Key:** `STRIPE_WEBHOOK_SECRET`

### 🔑 7. Shippo Shipping API Key (`SHIPPO_API_KEY`)
* **How to acquire:** In [app.goshippo.com](https://app.goshippo.com/) $\rightarrow$ Settings $\rightarrow$ API $\rightarrow$ Generate Live Token (`shippo_live_...`).
* **Variable Key:** `SHIPPO_API_KEY`

### 🔑 8. SMS Gateway Credentials (`SMS_GATEWAY_URL`, `SMS_GATEWAY_USER`, `SMS_GATEWAY_PASS`)
* **How to acquire:** Configure SMS provider or Android SMSGate bridge. Powers automated contact exchange greetings, two-way live chat SMS routing, and SMS marketing blasts.
* **Variable Keys:** `SMS_GATEWAY_URL`, `SMS_GATEWAY_USER`, `SMS_GATEWAY_PASS`

### 🔑 9. Google Maps API Key (`VITE_GOOGLE_MAPS_API_KEY`)
* **How to acquire:** Google Cloud Console $\rightarrow$ APIs & Services $\rightarrow$ Enable Distance Matrix API, Places API, Maps JavaScript API $\rightarrow$ Create API Key.
* **Variable Key:** `VITE_GOOGLE_MAPS_API_KEY`

### 🔑 10. AI Assistant Key (`GEMINI_API_KEY`)
* **How to acquire:** In Google AI Studio ([aistudio.google.com](https://aistudio.google.com/)) $\rightarrow$ Click **"Get API key"** $\rightarrow$ Copy key (`AIzaSy...`).
* **Variable Key:** `GEMINI_API_KEY`

---

## Phase 1: Discovery & Client Asset Onboarding
1. Conduct 45-minute kickoff call.
2. Collect SVG/PNG logo (save to `public/images/logo.png`), primary brand hex color (e.g. `#F59E0B`), business phone, support email, physical address, and operating hours.

---

## Phase 2: Firebase Cloud Infrastructure Setup & Hardened Rules
1. In Firebase Console $\rightarrow$ Create project $\rightarrow$ Enable Email/Password, Google OAuth, and Apple Sign-In.
2. Initialize Firestore Database in Production mode.
3. Deploy `firestore.rules` and `storage.rules`.
4. Initialize the Owner document in `/admins` collection: document ID = owner's Google email address, fields = `{ role: "owner", status: "offline" }`.

---

## Phase 3: Production Hosting & Domain Routing
1. Link GitHub repository to Vercel/production hosting.
2. Enter all acquired environment variables from Section 2 into Hosting Environment Variables.
3. Add custom domain (`clientdomain.com` & `www.clientdomain.com`). Set DNS A Record (`76.76.21.21`) & CNAME (`cname.vercel-dns.com`). Verify HTTPS SSL status.

---

## Phase 4: Codebase Customization (`src/siteConfig.ts` & Smart Cards)
1. Update `src/siteConfig.ts` with client metadata, phone, support email, address, theme colors, and Firebase client config.
2. Customize `Home.tsx`, `Services.tsx`, `Platform.tsx`, `BusinessCard.tsx` (`/card` Smart Card), `TermsOfService.tsx`.
3. Test Smart Business Card NFC tap flow and 2-way contact exchange (`api/_exchange-contact.ts`).

---

## Phase 5: Payment Gateways, Tap to Pay & POS Hardware Pairing
1. Configure Stripe Webhook endpoint `https://clientdomain.com/api/router?path=stripe-webhook`.
2. Enable Tap to Pay on Phone for contactless smartphone payments.
3. Pair physical Square POS Card Reader in `POSModule.tsx` if physical hardware checkout is desired.

---

## Phase 6: Complete Step-by-Step Module Configuration (All 25 Modules)

1. **Live Chats & Messaging (`ChatModule.tsx` & `ChatWidget.tsx`)**: Collection `/chats`. Real-time customer chat, audio chime alerts, 2-way SMS routing to staff phones, and Google Chat Space webhooks.
2. **Customer CRM & Unified Profiles (`CrmModule.tsx` & `PortalDashboard.tsx`)**: Collection `/pos_customers`. Aggregates orders, bookings, and contact exchange leads. LTV tracking, VIP tags, internal staff notes.
3. **Appointment Booking & Calendar (`BookingModule.tsx` & `BookingPage.tsx`)**: Collections `/bookings`, `/settings/availability`. Set business hours, slot durations, and 2-way Google Calendar ID sync.
4. **Event Ticketing & Sessions (`EventsModule.tsx`)**: Collections `/events`, `/event_tickets`. Set ticket tiers, attendee capacity limits, and automated email tickets.
5. **QR Door Ticket Scanner (`TicketScannerModule.tsx`)**: Camera scanner for instant QR ticket check-ins, duplicate prevention, and live attendance metrics at `/dashboard` -> Door Scanner.
6. **Custom Forms Builder (`FormsModule.tsx`)**: Collection `/custom_forms`. Build lead intake forms and view submission data tables.
7. **Inventory & Barcodes (`InventoryModule.tsx`)**: Collection `/inventory`. Add SKUs with L/W/H/weight dimensions, low stock alerts, and camera barcode scanner.
8. **Point of Sale & Tap to Pay (`PosModule.tsx`)**: Collections `/orders`, `/inventory`. Fast touch grid, sales tax rate, cash handling, and Tap to Pay on Phone.
9. **Online Store & Orders (`OrdersModule.tsx`)**: Collection `/orders`. E-commerce catalog sharing the exact same stock pool as POS, with interactive order status selectors.
10. **Digital Invoices & Estimates (`InvoicingModule.tsx`)**: Collection `/invoices`. Estimate drafting (`EST-xxx`), 1-tap invoice conversion (`INV-xxx`), and instant digital payment links (`/checkout?invoice=INV-xxx`).
11. **Digital Gift Cards (`GiftCardsModule.tsx`)**: Collection `/gift_cards`. Issue 16-digit codes (`GC-XXXX-XXXX-XXXX`) redeemable online or at POS.
12. **Memberships & Subscriptions (`SubscriptionsModule.tsx`)**: Collections `/membership_plans`, `/subscriptions`. Create recurring revenue tiers & verify MRR tracking.
13. **Promo Codes & Discounts (`DiscountsModule.tsx`)**: Collection `/discounts`. Create coupon codes (`% off` or `$ off`), min spend rules, and expiration dates.
14. **5-Star Google Review Gate (`ReviewsModule.tsx`)**: Collections `/settings/reviews`, `/reviews`. Set Google URL; test 4-5 star redirect vs 1-3 star internal gate.
15. **Shippo Order Fulfillment Center (`FulfillmentModule.tsx` & `api/_shippo.ts`)**: Live carrier rate comparison (USPS, UPS, FedEx) based on item dimensions, 1-tap postage label purchases.
16. **Live Delivery & Driver Dispatch (`DeliveriesModule.tsx`)**: Collections `/deliveries`, `/driver_locations`. Set delivery radius via Google Distance Matrix, dynamic distance fees, and driver dispatching.
17. **Blog & Content CMS (`BlogModule.tsx`)**: Collection `/blog_posts`. Article publishing, category tagging, and automatic SEO meta descriptions.
18. **Direct-to-Consumer (D2C) Content Engine (`D2CContentModule.tsx`)**: Private media storage, video streaming, digital courses, audio drops, and paywalled member vaults keeping 100% of sales.
19. **Automated Email Marketing Blasts (`EmailBlastsModule.tsx`)**: Collection `/email_blasts`. Compose rich promotional email campaigns sent via private SMTP.
20. **SMS Marketing Blasts (`SMSBlastsModule.tsx` & `api/_sms-webhook.ts`)**: Collection `/sms_opt_ins`. Text broadcasts with automated TCPA-compliant "STOP" / "UNSUBSCRIBE" webhook handler.
21. **Social Media Auto-Publishing (`SocialMediaModule.tsx` & `api/_social.ts`)**: Simultaneous post composer for Facebook, Instagram, Twitter (X), and YouTube with server-side API security.
22. **Real-Time Sales Analytics (`AnalyticsModule.tsx` & `api/_sync-sheets.ts`)**: Executive revenue graphs, ticket size averages, and automated Google Sheets synchronization.
23. **Staff Payroll Calculation (`PayrollModule.tsx`)**: Collection `/admins`. Automated timesheet wage multiplication and Stripe Connect direct deposit payouts.
24. **Employee Time Clock (`TimeclockModule.tsx`)**: Collection `/time_entries`. PIN-secured shift clock-in/out, live shift timer, break recording, and optional GPS geofencing.
25. **Mobile Driver Delivery App (`DriverApp.tsx` at `/driver`)**: Turn-by-turn routing, customer calling link, and 1-tap photo proof-of-delivery with GPS timestamps.

---

## Phase 7: Role-Based Access Control (RBAC) & Sovereign Vault Security

1. In Dashboard $\rightarrow$ Settings $\rightarrow$ Team & Roles $\rightarrow$ Create custom roles (Manager, Cashier, Receptionist, Driver) and assign specific module permissions.
2. **Owner Security Lock:** Confirm built-in `Owner` role is immutable, non-owner staff cannot invite or delete Owners, and 71 has zero backdoor access once handed over.

---

## Phase 8, 9 & 10: AI Management, QA Audit & Client Handover

1. Test natural language system modification using `GEMINI_API_KEY`.
2. Complete 100% QA audit (`/checkout`, `/booking`, `/portal`, `/card` NFC tap, mobile responsive check, SSL check).
3. 60-minute executive dashboard walkthrough with business owner. Deliver credentials document & setup guides. Hand over root database keys for permanent, sovereign ownership.

---

### 🖨️ How to View & Print:
* Open [client_implementation_playbook.html](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/client_implementation_playbook.html) in your browser.
* Click **🖨️ PRINT MASTER SETUP PLAYBOOK (MULTI-PAGE B&W)**.
