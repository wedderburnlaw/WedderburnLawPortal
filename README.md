<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# The Ultimate Business Core Template

A production-ready, full-stack business management and customer engagement template. This repository contains everything you need to run a modern, automated business—featuring a beautiful front-end portfolio, a comprehensive Client Portal, and a powerful Admin Dashboard packed with CRM, e-commerce, and marketing tools.

## 🚀 Features Overview

### 1. Powerful Admin Dashboard
- **CRM (Customer Relationship Management)**: Track customer profiles, purchase history, loyalty points, and notes.
- **Store & Inventory**: Manage physical and digital products, track stock, and process orders. Products have dynamic Shipping Dimensions configured directly in the Inventory Module (Length, Width, Height, Weight). The store checkout automatically restricts shipping based on whether items in the cart are eligible.
- **Fulfillment**: Dedicated Fulfillment Dashboard where staff can generate and print shipping labels directly via a live Shippo API. Dynamic Shipping & Fulfillment via Shippo: Auto-calculates optimal box sizes, fetches real-time carrier rates, and allows admins to buy/track postage directly from the dashboard. The 'Orders & Transactions' tab is kept clean for pure ledger/accounting history, while 'Fulfillment' handles the physical packing.
- **Social Media Management**: Publish, schedule, and analyze content across Facebook, Instagram, Twitter (X), and YouTube from a single unified publisher with private server API key security.
- **Interactive Industry Demos (`/demo`)**: Pre-configured sandbox templates for Retail, Sports Club, Services, and Restaurants with Dual Mode view toggles (Customer Storefront vs Admin Operating System).
- **Subscriptions & Memberships**: Automated recurring dues, membership tiers, and auto-billing.
- **Event Door Scanner**: Digital event ticket sales and QR code door check-in scanner.
- **Time Clock & Payroll**: Staff shift clock-in/out with PIN codes, hours tracking, and payroll calculations.
- **Invoicing System**: Generate, send, and track professional digital invoices directly to clients.
- **Point of Sale (POS)**: Process in-person transactions seamlessly with a dedicated POS module.
- **Event Management**: Create and manage upcoming events, ticket sales, and RSVPs.
- **Blog Engine**: Built-in markdown-supported blog editor to drive SEO and content marketing.
- **Custom Forms Builder**: Create dynamic lead capture and contact forms.
- **Marketing Blasts**: Send bulk Email and SMS marketing campaigns directly from the dashboard. Advanced SMS Marketing Blasts: Customers opt-in via their Portal dashboard by linking their phone number. If they reply "STOP", "UNSUBSCRIBE", etc., our automated Webhook endpoint automatically removes them from the blast list.

### 2. Beautiful Client Portal
- **Secure Authentication**: passwordless Phone/SMS sign-in, Google, Apple, and traditional Email/Password auth.
- **Account Linking**: Users can link multiple sign-in methods (Google + Phone + Email) to a single unified account.
- **Order & Invoice Tracking**: Clients can view past orders, track statuses, and pay outstanding invoices securely.
- **Digital Downloads**: Secure access to purchased digital assets.
- **Intelligent Onboarding**: Automatically prompts clients for missing profile information (like email or phone) and manages explicit SMS marketing opt-ins.

### 3. Automated Communication
- **Live Chat Widget**: Embeddable live chat that routes directly to your phone via Google Chat integration. Two-way SMS Live Chat Integration: Agents can receive chat notifications via SMS and reply directly to customer live chats using their phone (via SMSGate/custom APIs).
- **Admin Alerts**: Instant notifications via Email and SMS when you receive a new order, form submission, chat message, or booking.
- **Client Notifications**: Automated, customizable welcome texts, order confirmations, and appointment reminders.

## 🛠 Setup Instructions

1. **Install Dependencies:**
   ```bash
   npm install
   ```

2. **Configure Personal Data:**
   Copy the template configuration file to configure your personal details, services, and Firebase credentials:
   ```bash
   cp src/siteConfig.template.ts src/siteConfig.ts
   ```
   Open `src/siteConfig.ts` and fill in your information.

3. **Configure Environment Variables:**
   Copy the `.env.example` file to `.env`:
   ```bash
   cp .env.example .env
   ```
   Fill in the required API keys (e.g., Firebase, Stripe, Resend for emails).

4. **Start Development Server:**
   ```bash
   npm run dev
   ```

5. **Advanced Setup:**
   See `CHAT_SYSTEM_GUIDE.md` for instructions on setting up Firebase, Google Chat integration, and configuring webhooks for SMS and Email notifications.

## 📱 Mobile Friendly
The entire application, including the complex Admin Dashboard and POS module, is built with a mobile-first responsive design, meaning you can run your entire business from your smartphone.