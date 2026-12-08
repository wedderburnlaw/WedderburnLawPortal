# 🗺️ Master App Directory & Pages Index

**Brand / Provider:** 71 / Seventy One Services LLC  
**Primary Contact:** [seventyone071@gmail.com](mailto:seventyone071@gmail.com) | [📱 (971) 771-1710](tel:+19717711710)  
**Headquarters / Studio:** 60 Franklin Street, East Orange, NJ 07017  
**Official Website:** [https://www.Seventy1.net](https://www.Seventy1.net)  

---

## 📑 Quick Navigation
1. [Public Website & Core Pages](#1-public-website--core-pages)
2. [Commerce, Booking & Self-Service Pages](#2-commerce-booking--self-service-pages)
3. [Customer Account Portal (`/portal/*`)](#3-customer-account-portal-portal)
4. [Platform & Product Showcase Pages](#4-platform--product-showcase-pages)
5. [Interactive Industry Demos & Sandbox Sites](#5-interactive-industry-demos--sandbox-sites)
6. [Interactive Games & Projects](#6-interactive-games--projects)
7. [Courier & Delivery Fleet App](#7-courier--delivery-fleet-app)
8. [Admin Operations Dashboard (`/dashboard`)](#8-admin-operations-dashboard-dashboard)
9. [Backend Serverless API Endpoints (`/api/*`)](#9-backend-serverless-api-endpoints-api)
10. [Standalone HTML Documents & Offline Flyers](#10-standalone-html-documents--offline-flyers)

---

## 1. Public Website & Core Pages
Main website routes loaded under the primary site navigation and layout header/footer.

| URL Route | Source Component File | Description & Capabilities |
| :--- | :--- | :--- |
| [🔗 `/` (Home)](https://www.seventy1.net/) | [`src/pages/Home.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/Home.tsx) | **Main Homepage**: Hero banner, brand introduction, core services overview, bio, social proof, and contact call-to-action. |
| [🔗 `/services`](https://www.seventy1.net/services) | [`src/pages/Services.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/Services.tsx) | **Services Catalog**: Dedicated breakdown of the 4 core disciplines (Software, Audio Engineering, AI Visuals, Consulting). |
| [🔗 `/contact`](https://www.seventy1.net/contact) | [`src/pages/Contact.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/Contact.tsx) | **Interactive Contact Portal**: Multi-mode inquiry form supporting general inquiries and custom system requests ([`/contact?mode=bcos`](https://www.seventy1.net/contact?mode=bcos)). |
| [🔗 `/blog`](https://www.seventy1.net/blog) | [`src/pages/Blog.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/Blog.tsx) | **Public Blog & News CMS**: Feed of published business news, technical updates, and tutorials. |
| [🔗 `/blog/:id`](https://www.seventy1.net/blog) | [`src/pages/BlogPost.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/BlogPost.tsx) | **Individual Article Reader**: Full-page article display with social sharing links. |
| [🔗 `/faq`](https://www.seventy1.net/faq) | [`src/pages/FAQ.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/FAQ.tsx) | **Knowledgebase & FAQ**: Interactive collapsible questions regarding Business Core OS, ownership, data security, and setup. |
| [🔗 `/card`](https://www.seventy1.net/card) | [`src/pages/BusinessCard.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/BusinessCard.tsx) | **Smart Business Card (NFC Tap Destination)**: Interactive digital card with flip animation, 1-tap vCard address book saving, and **2-way contactless contact exchange modal** logging directly to CRM. |
| [🔗 `/code`](https://www.seventy1.net/code) | [`src/pages/Code.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/Code.tsx) | **Secret Developer Gateway**: Fast passcode shortcut for direct administrator authentication. |
| [🔗 `/terms`](https://www.seventy1.net/terms) | [`src/pages/TermsOfService.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/TermsOfService.tsx) | **Legal & Privacy Policies**: Terms of service, privacy disclosures, and refund policies. |
| [🔗 `/welcome`](https://www.seventy1.net/welcome) | [`src/pages/Welcome.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/Welcome.tsx) | **First-Time Visitor Splash**: Welcome modal and introduction to services. |
| [🔗 `/square-callback`](https://www.seventy1.net/square-callback) | [`src/pages/SquareCallback.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/SquareCallback.tsx) | **Square POS OAuth**: Redirect listener handling hardware terminal authorization from Square. |

---

## 2. Commerce, Booking & Self-Service Pages
Customer transaction pages for ordering products, booking appointments, purchasing event tickets, and tracking deliveries.

| URL Route | Source Component File | Description & Capabilities |
| :--- | :--- | :--- |
| [🔗 `/store`](https://www.seventy1.net/store) | [`src/pages/StorePage.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/StorePage.tsx) | **E-Commerce Storefront**: Product catalog, category filters, item details, real-time inventory counts, and shopping cart. |
| [🔗 `/checkout`](https://www.seventy1.net/checkout) | [`src/pages/Checkout.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/Checkout.tsx) | **Universal Checkout**: Secure credit card payments via Stripe, promo code redemption, and dynamic shipping options. |
| [🔗 `/pay/:orderId`](https://www.seventy1.net/checkout) | [`src/pages/Checkout.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/Checkout.tsx) | **Direct Payment Settlement**: Quick link for clients to pay custom quotes (`EST-...`) and active invoices (`INV-...`). |
| [🔗 `/track/:orderId`](https://www.seventy1.net/track/demo) | [`src/pages/OrderTracking.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/OrderTracking.tsx) | **Live Order Tracking**: Real-time order fulfillment timeline and live courier GPS map tracking. |
| [🔗 `/booking`](https://www.seventy1.net/booking) | [`src/pages/BookingPage.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/BookingPage.tsx) | **Online Appointment Scheduling**: Interactive calendar with buffer times, service selection, and **2-way Google Calendar synchronization**. |
| [🔗 `/booking/manage`](https://www.seventy1.net/booking/manage) | [`src/pages/ManageBooking.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/ManageBooking.tsx) | **Client Booking Self-Service**: Portal for clients to view, reschedule, or cancel confirmed appointments. |
| [🔗 `/events`](https://www.seventy1.net/events) | [`src/pages/EventsPage.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/EventsPage.tsx) | **Event Directory**: Upcoming workshops, performances, and community event listings. |
| [🔗 `/events/:id`](https://www.seventy1.net/events) | [`src/pages/EventDetailPage.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/EventDetailPage.tsx) | **Event Ticketing**: Ticket purchase screen with instant digital QR ticket issuance. |
| [🔗 `/forms/session/:id`](https://www.seventy1.net/forms/session/demo) | [`src/pages/FormSessionPage.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/FormSessionPage.tsx) | **Dynamic Intake Form Portal**: Standalone client onboarding and questionnaire form with automated email dispatch. |

---

## 3. Customer Account Portal (`/portal/*`)
Self-service dashboard where registered customers manage their profiles, orders, and tickets.

| URL Route | Source Component File | Description & Capabilities |
| :--- | :--- | :--- |
| [🔗 `/portal/login`](https://www.seventy1.net/portal/login) | [`src/pages/PortalLogin.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/PortalLogin.tsx) | **Customer Authentication**: Sign in via Google, SMS Phone OTP, or Email/Password. |
| [🔗 `/portal` (Overview)](https://www.seventy1.net/portal) | [`src/pages/PortalDashboard.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/PortalDashboard.tsx) | **Customer Profile & VIP Loyalty**: Displays lifetime spend, loyalty tier status, and active digital QR event tickets. |
| [🔗 `/portal` (Orders)](https://www.seventy1.net/portal) | [`src/pages/PortalDashboard.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/PortalDashboard.tsx) | **Purchase History**: Complete transaction log with downloadable receipts and delivery tracking links. |
| [🔗 `/portal` (Security)](https://www.seventy1.net/portal) | [`src/pages/PortalDashboard.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/PortalDashboard.tsx) | **Account Security**: Link/unlink phone and email addresses, update notification preferences, and manage SMS marketing consent. |

---

## 4. Platform & Product Showcase Pages
Commercial showcase pages detailing the Business Core OS platform architecture.

| URL Route | Source Component File | Description & Capabilities |
| :--- | :--- | :--- |
| [🔗 `/platform`](https://www.seventy1.net/platform)<br/>*(also [`/product/business-core-os`](https://www.seventy1.net/product/business-core-os))* | [`src/pages/Platform.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/Platform.tsx) | **Business Core OS Showcase**: Comprehensive breakdown of all 25 modules, D2C media engine, Tap to Pay on Phone, Private Data Vault guarantee, and interactive ROI pricing calculator. |
| [🔗 `/platform/module/:id`](https://www.seventy1.net/platform) | [`src/pages/BCOSModulePage.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/BCOSModulePage.tsx) | **Individual Module Deep Dive**: Standalone breakdown and checkout for specific individual modules (e.g., Booking, POS, Timeclock). |


---

## 5. Interactive Industry Demos & Sandbox Sites
Turnkey interactive demo storefronts allowing prospective clients to test drive industry-specific configurations.

| URL Route | Source Component File | Description & Capabilities |
| :--- | :--- | :--- |
| [🔗 `/demo`](https://www.seventy1.net/demo) | [`src/pages/DemoPage.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/DemoPage.tsx) | **Industry Sandbox Directory**: Hub for selecting pre-configured industry simulations. |
| [🔗 `/demo/retail`](https://www.seventy1.net/demo/retail) | [`src/pages/demo/DemoSite.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/demo/DemoSite.tsx) | **Retail & E-Commerce OS**: Shopify / Square POS alternative featuring live barcode scanner, order cart, and shipping labels. |
| [🔗 `/demo/sports`](https://www.seventy1.net/demo/sports) | [`src/pages/demo/DemoSite.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/demo/DemoSite.tsx) | **Sports Club & Academy OS**: PlayMetrics / TeamSnap alternative featuring event registration, roster check-ins, and waivers. |
| [🔗 `/demo/services`](https://www.seventy1.net/demo/services) | [`src/pages/demo/DemoSite.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/demo/DemoSite.tsx) | **Service Business OS**: Calendly / Acuity alternative featuring Google Calendar 2-way sync and custom intake forms. |
| [🔗 `/demo/restaurant`](https://www.seventy1.net/demo/restaurant) | [`src/pages/demo/DemoSite.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/demo/DemoSite.tsx) | **Restaurant & Local Delivery OS**: UberEats / Toast alternative featuring digital ordering, dispatch queue, and driver app. |

---

## 6. Interactive Games & Projects
Web-based interactive games developed and hosted by 71.

| URL Route | Source Component File | Description & Capabilities |
| :--- | :--- | :--- |
| [🔗 `/games`](https://www.seventy1.net/games)<br/>*(also [`/castcade`](https://www.seventy1.net/castcade))* | [`src/pages/GamesPage.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/GamesPage.tsx) | **Interactive Games Hub**: Showcase of 71 gaming projects. |
| [🔗 `/uno`](https://www.seventy1.net/uno) | [`src/pages/games/UnoGame.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/games/UnoGame.tsx) | **Multiplayer UNO Card Game**: Real-time Firebase multiplayer engine with custom room lobbies, in-game chat, and animated card deck. |
| [🔗 `newcastcade.web.app`](https://newcastcade.web.app/how-to-play) | External Web App | **Castcade**: Strategic dice-based card battle game developed by 71. |

---

## 7. Courier & Delivery Fleet App
Dedicated mobile app for independent couriers and local delivery staff.

| URL Route | Source Component File | Description & Capabilities |
| :--- | :--- | :--- |
| [🔗 `/driver`](https://www.seventy1.net/driver) | [`src/pages/DriverApp.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/DriverApp.tsx) | **Mobile Driver Delivery App**: Turn-by-turn navigation, 1-tap customer calling, delivery instructions, and 1-tap camera photo proof-of-delivery with GPS timestamps. |

---

## 8. Admin Operations Dashboard (`/dashboard`)
Accessible at [🔗 `/login`](https://www.seventy1.net/login) or [🔗 `/dashboard`](https://www.seventy1.net/dashboard). Contains all 25 modules managed under Role-Based Access Control (RBAC):

| Module Name | Tab ID | Component Source File | Key Capabilities |
| :--- | :--- | :--- | :--- |
| **Menu / Launchpad** | `menu` | [`src/pages/Dashboard.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/pages/Dashboard.tsx) | Grid launchpad displaying all activated modules. |
| **Live Chats** | `chats` | [`ChatModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/ChatModule.tsx) | Real-time chat inbox, agent claiming, 2-way SMS routing to staff phones, and Google Chat notifications. |
| **CRM Directory** | `crm` | [`CrmModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/CrmModule.tsx) | Unified customer profiles, lifetime spend (LTV), tags, staff notes, and 2-way Smart Business Card lead logs. |
| **Appointment Booking** | `booking` | [`BookingModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/BookingModule.tsx) | Schedule calendar, buffer times between sessions, and 2-way Google Calendar synchronization. |
| **Event Management** | `events` | [`EventsModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/EventsModule.tsx) | Event creator, ticket pricing tiers, capacity limits, and attendee roster. |
| **QR Door Scanner** | `ticket_scanner` | [`TicketScannerModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/TicketScannerModule.tsx) | Camera-based QR ticket scanner for bouncers/event coordinators with anti-fraud duplicate detection. |
| **Custom Forms** | `forms` | [`FormsModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/FormsModule.tsx) | Drag-and-drop form builder, submission inbox, and automated email forwarding. |
| **Inventory & Shipping** | `inventory` | [`InventoryModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/InventoryModule.tsx) | Stock tracking, dimensional package parameters (L x W x H x Wt), barcode scanning, and low-stock alerts. |
| **Point of Sale** | `pos` | [`PosModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/PosModule.tsx) | Touchscreen cash register, barcode lookup, and **Tap to Pay on Phone** (iPhone & Android via Stripe/Square). |
| **Order Fulfillment** | `orders` | [`OrdersModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/OrdersModule.tsx) | Order lifecycle queue (Pending, Processing, Completed, Refunded) and printable packing receipts. |
| **Digital Invoicing** | `invoices` | [`InvoicingModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/InvoicingModule.tsx) | Itemized quote generator (`EST-...`), 1-click invoice conversion (`INV-...`), partial deposits, and digital payment links. |
| **Gift Cards** | `gift_cards` | [`GiftCardsModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/GiftCardsModule.tsx) | 16-digit gift card generation and in-store/online balance redemption. |
| **Subscriptions** | `subscriptions` | [`SubscriptionsModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/SubscriptionsModule.tsx) | Recurring billing plans, active subscriber roster, and auto-calculated Monthly Recurring Revenue (MRR). |
| **Promo Codes** | `discounts` | [`DiscountsModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/DiscountsModule.tsx) | Fixed $ and % discount codes, minimum spend conditions, and expiration rules. |
| **Reviews & Feedback** | `reviews` | [`ReviewsModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/ReviewsModule.tsx) | Smart 5-star Google review gate (positive reviews go to Google Business, negative reviews route to private manager form). |
| **Shipping Postage** | `fulfillment` | [`FulfillmentModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/FulfillmentModule.tsx) | Shippo carrier integration for live USPS/UPS/FedEx rates and 1-click printable shipping labels. |
| **Courier Dispatch** | `deliveries` | [`DeliveriesModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/DeliveriesModule.tsx) | Local delivery queue, driver assignment, batch routing, and live courier GPS tracking. |
| **Blog & Content CMS** | `blog` | [`BlogModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/BlogModule.tsx) | Markdown blog article composer, category tagging, and publishing controls. |
| **Email Marketing** | `email_blasts` | [`EmailBlastsModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/EmailBlastsModule.tsx) | Broadcast email marketing campaigns dispatched across your CRM database segments. |
| **SMS Marketing** | `sms_blasts` | [`SMSBlastsModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/SMSBlastsModule.tsx) | Text message marketing engine with automated opt-out / STOP compliance. |
| **Social Media** | `social_media` | [`SocialMediaModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/SocialMediaModule.tsx) | Multi-channel social media scheduler for Facebook, Instagram, Twitter (X), and YouTube. |
| **Business Analytics** | `analytics` | [`AnalyticsModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/AnalyticsModule.tsx) | Gross revenue charts, order counts, average ticket size, and automatic sales export to Google Sheets. |
| **Payroll & Direct Deposit** | `payroll` | [`PayrollModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/PayrollModule.tsx) | Timesheet wage calculation and Stripe Connect automated electronic payouts. |
| **Universal Time Clock** | `timeclock` | [`TimeclockModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/TimeclockModule.tsx) | Staff PIN shift clock-in/out, live shift timers, break recording, and GPS geofencing. |
| **Settings & RBAC** | `settings` | [`SettingsModule.tsx`](file:///c:/Users/71/antigravity/Personal-Hub/src/modules/dashboard/SettingsModule.tsx) | Location switcher, business operating hours, team permissions & custom roles, Stripe/Square keys, and SMS gateway credentials. |

---

## 9. Backend Serverless API Endpoints (`/api/*`)
Serverless backend functions powering database operations, emails, SMS, and payments:

### 💬 Messaging & Communication
- [`api/_chat-notification.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_chat-notification.ts) — Sends instant email and Google Chat DM alerts when a website visitor starts a live chat.
- [`api/_contact.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_contact.ts) — Processes public contact inquiries and dispatches notifications.
- [`api/_send-sms.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_send-sms.ts) — Sends direct 1-to-1 SMS messages to customers.
- [`api/_sms-welcome.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_sms-welcome.ts) — Sends automated SMS greeting when a prospect exchanges contact info via Smart Business Card.
- [`api/_sms-blast.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_sms-blast.ts) — Dispatches bulk SMS marketing broadcasts to subscribed customers.
- [`api/_sms-webhook.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_sms-webhook.ts) & [`_sms-register-webhook.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_sms-register-webhook.ts) — Listens for incoming customer SMS text replies and handles opt-outs ("STOP").
- [`api/_email-blast.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_email-blast.ts) — Sends broadcast HTML marketing emails to CRM contacts.
- [`api/_crm-email.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_crm-email.ts) — Sends 1-on-1 CRM customer emails and notifications.
- [`api/_inactivity-email.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_inactivity-email.ts) — Alerts staff when a live chat session has been inactive.

### 📇 Smart Business Cards & Networking
- [`api/_exchange-contact.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_exchange-contact.ts) — Captures visitor details during 2-way card tap directly into `pos_customers` in Firestore.
- [`api/_vcard.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_vcard.ts) — Generates and downloads the dynamic contact `.vcf` file.

### 📅 Calendar & Bookings
- [`api/_calendar-freebusy.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_calendar-freebusy.ts) — Queries Google Calendar API to find open, conflict-free appointment slots.
- [`api/_calendar-insert.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_calendar-insert.ts) — Creates confirmed bookings as Google Calendar events.
- [`api/_booking-email.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_booking-email.ts) — Dispatches automated appointment confirmation receipts.
- [`api/_booking-reschedule.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_booking-reschedule.ts) — Modifies appointment dates/times and updates Google Calendar.
- [`api/_booking-cancel.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_booking-cancel.ts) — Cancels bookings and deletes calendar events.
- [`api/_fetch-ical.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_fetch-ical.ts) — Generates iCal subscriptions for calendar syncing.

### 💳 Payments & Stripe Connect
- [`api/_stripe-intent.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_stripe-intent.ts) — Creates secure Stripe PaymentIntents for store checkouts and invoices.
- [`api/_stripe-webhook.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_stripe-webhook.ts) — Listens for Stripe payment confirmations, order settlements, and refunds.
- [`api/_capture-payment.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_capture-payment.ts) — Authorizes and captures credit card transactions.
- [`api/_refund-payment.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_refund-payment.ts) — Automatically triggers partial or full Stripe refunds.
- [`api/_connect-create-account.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_connect-create-account.ts) — Provisions staff bank accounts on Stripe Connect.
- [`api/_connect-create-account-link.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_connect-create-account-link.ts) — Generates Stripe onboarding URLs for staff bank accounts.
- [`api/_connect-create-login-link.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_connect-create-login-link.ts) — Generates direct Stripe dashboard login links.
- [`api/_connect-transfer.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_connect-transfer.ts) — Triggers automated electronic payroll transfers to staff bank accounts.

### 📦 Shipping & Invoices
- [`api/_shippo.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_shippo.ts) — Connects to Shippo carrier API to fetch live rates and generate shipping labels.
- [`api/_invoice-send.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_invoice-send.ts) — Generates and emails itemized invoices with direct payment links.
- [`api/_sync-sheets.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_sync-sheets.ts) — Automatically exports Firestore sales and customer databases to Google Sheets.
- [`api/_invite-staff.ts`](file:///c:/Users/71/antigravity/Personal-Hub/api/_invite-staff.ts) — Generates team invitations with assigned role permissions.

---

## 10. Standalone HTML Documents & Offline Flyers
Located in the root directory and inside `docs/client/`:

| Document Name | Direct File Link | Description & Use |
| :--- | :--- | :--- |
| **Executive Business Plan (Browser Viewer)** | [`docs/BUSINESS_PLAN.html`](file:///c:/Users/71/antigravity/Personal-Hub/docs/BUSINESS_PLAN.html) | Standalone interactive offline viewer of the full BCOS business plan, market TAM/SAM/SOM, and financials. |
| **Executive Business Plan (Markdown)** | [`docs/BUSINESS_PLAN.md`](file:///c:/Users/71/antigravity/Personal-Hub/docs/BUSINESS_PLAN.md) | Markdown version of the full BCOS executive business plan. |
| **Interactive Smart Business Card Simulator** | [`business_cards.html`](file:///c:/Users/71/antigravity/Personal-Hub/business_cards.html) | Full-screen visual NFC card preview. |
| **Master Services Catalog (HTML)** | [`docs/client/71_SERVICES_AND_OFFERINGS_CATALOG.html`](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/71_SERVICES_AND_OFFERINGS_CATALOG.html) | Complete presentation of all 4 disciplines (Software, Audio Engineering, AI Visuals, Consulting). |
| **Master Services Catalog (Markdown)** | [`docs/client/71_SERVICES_AND_OFFERINGS_CATALOG.md`](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/71_SERVICES_AND_OFFERINGS_CATALOG.md) | Markdown version of the full services catalog. |
| **1-Page Printable Feature Guide** | [`docs/client/business_os_feature_guide.html`](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/business_os_feature_guide.html) | 3-column layout calibrated to fit the entire feature guide on **1 single 8.5x11 page**. |
| **2-Page Duplex Feature Guide** | [`docs/client/business_os_feature_guide_2page.html`](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/business_os_feature_guide_2page.html) | 2-column layout formatted with larger text to fill **front & back (2 full pages)**. |
| **1-Page Commercial Platform Flyer** | [`docs/client/Business_Core_OS_Platform_Flyer.html`](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/Business_Core_OS_Platform_Flyer.html) | Fixed 10.7-inch commercial sales sheet. |
| **Executive Pitch Deck Flyer** | [`docs/client/business_core_os_pitch.html`](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/business_core_os_pitch.html) | Presentation flyer with comparison tables and QR code. |
| **Client Setup Playbook** | [`docs/client/client_setup_guide.html`](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/client_setup_guide.html) | Plain-English guide for new business owners to configure their system. |
| **10-Step Implementation Roadmap** | [`docs/client/client_implementation_playbook.md`](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/client_implementation_playbook.md) | Technical rollout guide from scoping to data vault handoff. |
| **Onboarding Checklist** | [`docs/client/client_implementation_checklist.md`](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/client_implementation_checklist.md) | Step-by-step verification checklist for new deployments. |
| **Master Secrets Checklist** | [`docs/client/client_onboarding_secrets_template.md`](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/client_onboarding_secrets_template.md) | Environment variable template for hosting deployment. |
| **Client Implementation Invoice** | [`docs/client/business_core_os_invoice.html`](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/business_core_os_invoice.html) | Itemized proposal and billing template. |
| **16-Scene Demo Video Script** | [`docs/client/feature_demo_video_script.md`](file:///c:/Users/71/antigravity/Personal-Hub/docs/client/feature_demo_video_script.md) | Script for video presentations and marketing walkthroughs. |
| **Marketing Guidelines** | [`docs/developer/MARKETING_GUIDELINES.md`](file:///c:/Users/71/antigravity/Personal-Hub/docs/developer/MARKETING_GUIDELINES.md) | Competitive positioning vs. Shopify, Toast, Calendly, and Popl. |
| **Developer Secrets Reference** | [`docs/developer/secrets_checklist.md`](file:///c:/Users/71/antigravity/Personal-Hub/docs/developer/secrets_checklist.md) | Complete environment variable reference. |
