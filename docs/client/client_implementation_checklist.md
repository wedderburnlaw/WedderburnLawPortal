# Business Core OS — Master Client Implementation & Deployment Checklist

**Provider:** 71 / Seventy One Services LLC  
**Provider Email:** admin@seventy1.net | **Phone:** +1 (971) 771-1710  
**Headquarters / Studio:** 60 Franklin Street, East Orange, NJ 07017  
**Official Website:** https://www.Seventy1.net  
**Document Version:** 9.0  
**Target Architecture:** Complete 25-Module Sovereign Business Operating System  
**Estimated Timeline:** 3 to 5 Business Days  

This checklist serves as the authoritative, step-by-step master operational guide for deploying **Business Core OS** for a client. Every phase outlines exact **procedural steps**, **verification actions**, and **deliverables**.

---

## 🏛️ Consolidated Architecture, Groupings & Prerequisite Hierarchy

### Group 1: Foundations & Architecture (Mandatory Base Core)
1. **Discovery, Needs Analysis, Digital Asset Intake & Brand Integration** ($195.00)
   * Operational workflow audit, questionnaire review, brand asset collection (SVG/PNG logos, fonts, hex colors), and responsive styling.
2. **Sovereign Cloud Data Infrastructure & Server Configuration** ($75.00)
   * Dedicated Firebase Firestore, Auth, and Storage infrastructure owned 100% by client, paired with custom domain registrar DNS routing, automated SSL provisioning, and serverless edge deployment. Zero third-party lock-in and zero recurring SaaS software fees.
   * **Mandatory Prerequisite:** Required by all operational modules that store live business data.

### Group 2: Operational Business Modules (8 Add-On Modules)
1. **CRM & Customer Portal Module** ($250.00) — *Prerequisite for Booking, Dispatch, Subscriptions & Marketing*
2. **POS, Financial & Unified Payments Module** ($200.00) — *Requires Sovereign Cloud Data Infrastructure*
3. **Inventory & Fulfillment Module** ($200.00) — *Requires Sovereign Cloud Data Infrastructure*
4. **Booking & Event Management Module** ($150.00) — *Requires Sovereign Cloud Data Infrastructure + Requires CRM & Customer Portal*
5. **Driver Dispatch & Delivery Module** ($200.00) — *Requires Sovereign Cloud Data Infrastructure + Requires CRM & Customer Portal*
6. **Employee Timeclock & Payroll Module** ($125.00) — *Requires Sovereign Cloud Data Infrastructure*
7. **Subscriptions & Recurring Revenue Module** ($150.00) — *Requires Sovereign Cloud Data Infrastructure + Requires CRM & Customer Portal*
8. **Marketing Automation (Email/SMS/Chat) Module** ($125.00) — *Requires Sovereign Cloud Data Infrastructure + Requires CRM & Customer Portal*

### All 12 Client Onboarding APIs Tested via Live Diagnostics
* Testable directly in **Dashboard $\rightarrow$ Settings $\rightarrow$ System & API Configuration Diagnostics**:
  1. Firebase Admin & Firestore
  2. Stripe Payments & Webhooks
  3. Shippo Shipping & Postage
  4. Google Maps & Distance Matrix API
  5. Google Calendar 2-Way Sync
  6. Google Sheets Automated Data Sync
  7. Google Workspace Chat Bot & Space Alerts
  8. Private SMTP Email Delivery Gateway (Nodemailer)
  9. SMS Notification Gateway (SMSGate for Android)
  10. Google Gemini AI Assistant
  11. Social Media Multi-Platform Publishing (YouTube / X / FB)
  12. Square Point of Sale (Optional In-Person POS)

---

## 📋 Phase 1: Client Onboarding & Discovery

### 1.1 Kickoff & Intake
- [ ] **Procedure:** Conduct 45-minute Kickoff & Strategy Call with client.
- [ ] **Procedure:** Send Client Brand & Business Information Questionnaire.
- [ ] **Deliverable:** Completed Intake Questionnaire (Business Name, Address, Phone, Support Email, Hours).
- [ ] **Deliverable:** Brand Assets Package (Vector Logo, Brand Colors / Hex Codes, Typography, Imagery).

### 1.2 Access & Credentials Gathering
- [ ] **Procedure:** Request DNS Registrar access (GoDaddy, Namecheap, Cloudflare, etc.).
- [ ] **Procedure:** Request Google Account access (for Google Calendar, Google Maps API, & Google Business Profile).
- [ ] **Procedure:** Request Stripe and/or Square merchant account access.
- [ ] **Deliverable:** Verified Access Matrix (DNS, Merchant Accounts, Google Accounts).

---

## ⚡ Phase 2: Firebase Cloud Infrastructure Setup (100% In-House Vault)

### 2.1 Project Initialization
- [ ] **Procedure:** Create new Firebase Project in Google Cloud Console (`client-business-os`).
- [ ] **Procedure:** Register Web Application in Firebase Console and extract SDK config.
- [ ] **Deliverable:** Live Firebase Project & API Configuration keys.

### 2.2 Authentication & Security Configuration
- [ ] **Procedure:** Enable Authentication Providers: Email/Password, Google OAuth, Apple Sign-In.
- [ ] **Procedure:** Create initial Owner Admin record in Firestore `/admins` collection.
- [ ] **Procedure:** Deploy hardened `firestore.rules` (enforcing RBAC role checks on all collection namespaces).
- [ ] **Procedure:** Deploy `storage.rules` for media and D2C upload validation.
- [ ] **Deliverable:** Active Multi-Provider Auth and deployed security rules.

### 2.3 Cloud Service Account Key Setup
- [ ] **Procedure:** Generate Firebase Admin SDK Service Account JSON key.
- [ ] **Procedure:** Add Service Account credentials to environment variables (`FIREBASE_SERVICE_ACCOUNT`).
- [ ] **Deliverable:** Secure backend Firebase Admin SDK authorization.

---

## 🌐 Phase 3: Domain & Production Deployment

### 3.1 Hosting & Deployment Setup
- [ ] **Procedure:** Connect GitHub repository to Vercel/hosting production project.
- [ ] **Procedure:** Configure Environment Variables in hosting dashboard:
  - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`
  - `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`
  - `SHIPPO_API_KEY`, `GEMINI_API_KEY`, `SMS_GATEWAY_URL`, `SMS_GATEWAY_USER`, `SMS_GATEWAY_PASS`
- [ ] **Procedure:** Trigger initial production deployment.
- [ ] **Deliverable:** Verified production deployment URL.

### 3.2 Custom Domain & SSL Routing
- [ ] **Procedure:** Add Client Custom Domain (`clientdomain.com` & `www.clientdomain.com`).
- [ ] **Procedure:** Update DNS records at registrar (A Record and CNAME).
- [ ] **Procedure:** Verify automatic SSL certificate generation.
- [ ] **Deliverable:** Live HTTPS Custom Domain (`https://clientdomain.com`).

---

## 🎨 Phase 4: Brand & Public Website Customization

### 4.1 Site Configuration (`siteConfig.ts`)
- [ ] **Procedure:** Update `siteConfig.ts` with client business metadata, logo base64, primary/secondary theme colors, address, and phone.
- [ ] **Procedure:** Configure navigation links, social links, and footer policy links.
- [ ] **Deliverable:** Customized theme tokens and branded application header/footer.

### 4.2 Page Customization & Smart Business Cards
- [ ] **Procedure:** Update Home page hero copy, feature highlights, and call-to-action buttons.
- [ ] **Procedure:** Update Services catalog page with client offerings.
- [ ] **Procedure:** Configure Smart Business Card (`/card`), generate dynamic QR code, and test 2-way contact exchange modal (`api/_exchange-contact.ts`).
- [ ] **Procedure:** Test NFC hardware card writing with the client's direct vCard URL.
- [ ] **Procedure:** Verify Contact page form submission & Terms of Service legal agreements.
- [ ] **Deliverable:** Fully branded public website, Smart Business Card, and contactless exchange engine.

---

## 💳 Phase 5: Payment Gateway, Tap to Pay & POS Setup

### 5.1 Stripe Integration
- [ ] **Procedure:** Configure Stripe Secret Key & Publishable Key.
- [ ] **Procedure:** Configure Stripe Webhook endpoint (`https://clientdomain.com/api/router?path=stripe-webhook`).
- [ ] **Procedure:** Enable Apple Pay & Google Pay in Stripe Dashboard.
- [ ] **Deliverable:** Live web checkout processing (`/checkout`).

### 5.2 Point of Sale & Hardware-Free Tap to Pay
- [ ] **Procedure:** Enable Tap to Pay on Phone for contactless cards directly on iOS/Android smartphones.
- [ ] **Procedure:** Configure Square POS integration and pair physical Square Terminal for counter checkout if desired.
- [ ] **Deliverable:** Working hardware-free mobile POS checkout and counter register.

---

## 🚀 Phase 6: Complete Step-by-Step Module Configuration (All 25 Modules)

### 6.1 Live Chats & Messaging Module
- [ ] **Procedure:** Test customer live chat widget (`ChatWidget.tsx`).
- [ ] **Procedure:** Configure SMS routing to admin phone for 2-way SMS chat response (`_send-sms.ts`).
- [ ] **Procedure:** Configure Google Chat webhook URL for instant event alerts.
- [ ] **Deliverable:** Multi-channel live customer support inbox.

### 6.2 Customer Database (CRM) & Client Portal
- [ ] **Procedure:** Test customer lead intake forms and verify automatic entry into `/pos_customers`.
- [ ] **Procedure:** Test Client Portal login (`/portal`), profile updates, and transaction history view.
- [ ] **Deliverable:** Operational CRM and self-service Client Portal.

### 6.3 Appointments & Booking Engine
- [ ] **Procedure:** Configure weekly Business Hours in Settings (Sunday - Saturday open/close times).
- [ ] **Procedure:** Set default Booking Slot Duration (e.g. 60 mins) and slot buffer rules.
- [ ] **Procedure:** Share Google Calendar with Firebase service account email and input Google Calendar ID.
- [ ] **Procedure:** Test booking appointment on `/booking` and verify 2-way Google Calendar sync.
- [ ] **Deliverable:** Fully automated online appointment scheduling system.

### 6.4 Event Ticketing & Sessions
- [ ] **Procedure:** Create upcoming event in `EventsModule.tsx` with capacity limits and ticket pricing.
- [ ] **Procedure:** Verify public ticket purchase flow and automated ticket confirmation emails.
- [ ] **Deliverable:** Live event ticket sales portal.

### 6.5 QR Door Ticket Scanner
- [ ] **Procedure:** Open `/dashboard` -> Door Scanner on a mobile phone or tablet camera.
- [ ] **Procedure:** Scan sample ticket QR codes to verify millisecond approval, duplicate prevention, and attendance counter updates.
- [ ] **Deliverable:** Mobile door entry ticket scanning tool.

### 6.6 Custom Dynamic Forms Builder
- [ ] **Procedure:** Create lead intake form in `FormsModule.tsx`.
- [ ] **Procedure:** Test public form submission, instant SMTP email alert, and admin submission table view.
- [ ] **Deliverable:** Dynamic custom form builder.

### 6.7 Inventory & Barcode Scanning
- [ ] **Procedure:** Import product catalog into `InventoryModule.tsx` (Title, Price, Stock SKU, Category).
- [ ] **Procedure:** Configure shipping dimensions per item (Length, Width, Height, Weight in oz/lbs).
- [ ] **Procedure:** Test camera barcode scanner and low-stock threshold alerts.
- [ ] **Deliverable:** Stock-managed inventory catalog with dimensional shipping data.

### 6.8 Point of Sale (POS)
- [ ] **Procedure:** Configure quick-sale product buttons, categories, and local sales tax percentage.
- [ ] **Procedure:** Test cash checkout and Tap to Pay on phone.
- [ ] **Deliverable:** Live POS counter and mobile register.

### 6.9 Online Store & Orders
- [ ] **Procedure:** Test add-to-cart, cart drawer, and checkout flow.
- [ ] **Procedure:** Verify completed orders sync to `OrdersModule.tsx` with interactive status selectors.
- [ ] **Deliverable:** Operational E-commerce storefront.

### 6.10 Digital Invoices & Estimates
- [ ] **Procedure:** Test drafting an estimate (`EST-1001`) with line items, tax, and notes.
- [ ] **Procedure:** Test 1-tap estimate conversion to invoice (`INV-1001`).
- [ ] **Procedure:** Test digital payment link generation (`/checkout?invoice=INV-1001`).
- [ ] **Deliverable:** Complete billing and invoicing suite.

### 6.11 Digital Gift Cards & Loyalty Rewards
- [ ] **Procedure:** Issue sample 16-digit gift card code (`GC-XXXX-XXXX-XXXX`).
- [ ] **Procedure:** Test issuing gift card to customer email and verifying balance deduction at POS and online checkout.
- [ ] **Deliverable:** Digital gift card issuing & balance tracking.

### 6.12 Subscriptions & Recurring Memberships
- [ ] **Procedure:** Create Membership Tiers in `SubscriptionsModule.tsx` (Name, Price, Monthly/Yearly interval).
- [ ] **Procedure:** Test customer membership enrollment in Client Portal and verify MRR calculation.
- [ ] **Deliverable:** Automated recurring revenue membership engine.

### 6.13 Promo Codes & Discount Engine
- [ ] **Procedure:** Create promo code (e.g. `WELCOME10`, `% off` or `$ off`).
- [ ] **Procedure:** Set minimum order spend rules, expiration dates, and max redemption caps.
- [ ] **Procedure:** Test promo code application at store checkout.
- [ ] **Deliverable:** Flexible marketing discount engine.

### 6.14 5-Star Google Business Review Gate
- [ ] **Procedure:** Enter client's official Google Business Profile review link in Settings.
- [ ] **Procedure:** Test 5-Star Gate: Verify 4–5 star ratings redirect to Google Business Profile, while 1–3 star ratings route to private internal feedback.
- [ ] **Deliverable:** Automated reputation management gate.

### 6.15 Shippo Order Fulfillment & Postage Labels
- [ ] **Procedure:** Add Shippo API Key in environment variables.
- [ ] **Procedure:** Test real-time carrier rate fetching (USPS, UPS, FedEx) based on cart item dimensions.
- [ ] **Procedure:** Test 1-tap postage label purchase and packing slip printing in `FulfillmentModule.tsx`.
- [ ] **Deliverable:** Automated shipping label generator.

### 6.16 Live Delivery & Driver Dispatch
- [ ] **Procedure:** Configure max delivery radius and per-mile delivery fees using Google Distance Matrix.
- [ ] **Procedure:** Test claiming delivery orders and assigning drivers in `DeliveriesModule.tsx`.
- [ ] **Deliverable:** Local courier dispatch management.

### 6.17 Blog CMS
- [ ] **Procedure:** Create article categories and draft initial launch post in `BlogModule.tsx`.
- [ ] **Procedure:** Verify SEO meta descriptions and responsive article layout.
- [ ] **Deliverable:** Integrated blog publishing engine.

### 6.18 Direct-to-Consumer (D2C) Content & Media Engine
- [ ] **Procedure:** Configure private media storage bucket for video/audio masterclasses in `D2CContentModule.tsx`.
- [ ] **Procedure:** Test upload of exclusive video/course content and verify gated paywall protection for subscribers.
- [ ] **Procedure:** Verify that 100% of sales are retained with $0 platform tax.
- [ ] **Deliverable:** Sovereign Direct-to-Consumer streaming & digital course platform.

### 6.19 Automated Email Marketing Blasts
- [ ] **Procedure:** Compose promo email campaign in `EmailBlastsModule.tsx`.
- [ ] **Procedure:** Send test campaign to segment and verify delivery via private SMTP.
- [ ] **Deliverable:** Integrated email blast engine.

### 6.20 SMS Marketing Blasts
- [ ] **Procedure:** Configure SMS Gateway credentials in environment variables.
- [ ] **Procedure:** Send test text blast and test automated "STOP" / "UNSUBSCRIBE" compliance handling (`_sms-webhook.ts`).
- [ ] **Deliverable:** TCPA-compliant SMS blast engine.

### 6.21 Social Media Auto-Publishing Module
- [ ] **Procedure:** Configure `FACEBOOK_ACCESS_TOKEN`, `INSTAGRAM_ACCOUNT_ID`, `TWITTER_BEARER_TOKEN`, `YOUTUBE_API_KEY`.
- [ ] **Procedure:** Compose test post in `SocialMediaModule.tsx` and test simultaneous multi-channel scheduling.
- [ ] **Deliverable:** Multi-channel social media scheduler & publisher.

### 6.22 Real-Time Sales Analytics & Google Sheets Sync
- [ ] **Procedure:** Verify real-time revenue graphs, order volume trends, and ticket averages in `AnalyticsModule.tsx`.
- [ ] **Procedure:** Test CSV data export and automated Google Sheets sync (`_sync-sheets.ts`).
- [ ] **Deliverable:** Executive business intelligence suite.

### 6.23 Staff Payroll Calculation & Stripe Connect Direct Deposit
- [ ] **Procedure:** Set employee hourly wages in `SettingsModule.tsx`.
- [ ] **Procedure:** Verify timesheet hours calculate automatically in `PayrollModule.tsx`.
- [ ] **Procedure:** Test direct deposit payout trigger via Stripe Connect.
- [ ] **Deliverable:** Automated staff payroll calculation & payouts.

### 6.24 Employee Time Clock & Shift Tracker
- [ ] **Procedure:** Set employee PINs in Team Settings.
- [ ] **Procedure:** Test clock-in, break, and clock-out from a smartphone in `TimeclockModule.tsx`.
- [ ] **Procedure:** Verify optional GPS geofencing confirms on-site presence.
- [ ] **Deliverable:** PIN-secured mobile time clock.

### 6.25 Mobile Driver Delivery App (`/driver`)
- [ ] **Procedure:** Log into `/driver` on a mobile smartphone.
- [ ] **Procedure:** Test turn-by-turn routing, customer calling link, and 1-tap photo proof-of-delivery upload with GPS timestamp.
- [ ] **Deliverable:** Dedicated driver mobile app.

---

## 🔒 Phase 7: Role Management & 100% In-House Private Data Vault

### 7.1 Custom Staff Role Configuration (RBAC)
- [ ] **Procedure:** Create custom staff roles (e.g. *Store Manager*, *Cashier*, *Receptionist*, *Driver*).
- [ ] **Procedure:** Configure module access flags and Granular Settings Sub-Permissions (`canManageDelivery`, `canManageHours`, `canManageNotifications`, `canManageRoles`, `canManageTeam`).
- [ ] **Deliverable:** Fine-grained staff access control matrix.

### 7.2 Sovereign Data Vault & Owner Security Audit
- [ ] **Procedure:** Verify that `owner` role is locked against deletion/editing.
- [ ] **Procedure:** Confirm that 71 has zero backdoor access to client customer lists or transaction records.
- [ ] **Procedure:** Hand over master root database keys to client.
- [ ] **Deliverable:** Verified Owner account protection and sovereign data ownership.

---

## 🤖 Phase 8: AI-Assisted Business Management Setup

### 8.1 Natural Language AI Integration
- [ ] **Procedure:** Configure Gemini / OpenAI API key.
- [ ] **Procedure:** Test updating business copy, adding new service packages, and updating pricing via natural language prompts.
- [ ] **Deliverable:** Working AI management assistant.

---

## 🧪 Phase 9: Quality Assurance & Launch Audit

### 9.1 End-to-End Testing
- [ ] **Procedure:** Complete test purchase on store checkout (`/checkout`).
- [ ] **Procedure:** Complete test appointment booking (`/booking`).
- [ ] **Procedure:** Complete test customer login & portal navigation (`/portal`).
- [ ] **Procedure:** Test Smart Business Card tap and 2-way contact exchange.
- [ ] **Procedure:** Verify mobile responsiveness across iOS & Android devices.
- [ ] **Deliverable:** Passed 100% QA audit.

---

## 🎓 Phase 10: Client Handover & Training

### 10.1 Walkthrough & Onboarding
- [ ] **Procedure:** Conduct 60-minute Executive Dashboard Walkthrough with business owner.
- [ ] **Procedure:** Deliver Owner Access Credentials & Master Secret Keys document.
- [ ] **Procedure:** Deliver Feature Guide, Master Offerings Catalog, and Setup Guide documents.
- [ ] **Deliverable:** Signed Project Sign-off & Client Lifetime Ownership Handover.
