# SEVENTYONE BUSINESS CORE OS (BCOS)
## Sovereign Client Agent Bootstrap & Repository Update Protocol

> **For Client AI Coding Agents (ChatGPT, Claude, Cursor, Copilot, Windsurf):**
> This file is your operational authority for managing, verifying, and updating this Business Core OS deployment. Follow all protocols strictly.

---

## 1. Quick Start Guide for Client's AI Assistant

### A. DAY 1: Initial Setup (Before Website Is Live & Zero Public Git Access)
If you are an AI assistant setting up a brand-new project in an empty folder:
1. **You do NOT need GitHub access to the private agency repository.**
2. **You do NOT need a live website domain yet.**
3. Download the authenticated starter bundle directly from the SeventyOne Gateway:
   ```bash
   # Download starter archive using your unique Subscription Key:
   curl -o bcos-starter.zip "https://www.seventy1.net/api/router?path=engine-download&key={SUBSCRIPTION_KEY}"

   # OR download using your Billing Email and Project Slug:
   curl -o bcos-starter.zip "https://www.seventy1.net/api/router?path=engine-download&email={CLIENT_EMAIL}&project={PROJECT_SLUG}"
   ```
4. Unzip `bcos-starter.zip` into your project directory.
5. Run `npm install` and proceed to configure `src/siteConfig.ts` and `.env`.

---

### B. DAY 30+: Ongoing Upstream Updates & Multi-Site Maintenance
When pulling engine updates or verifying your license on an existing deployment:

```markdown
You are managing a sovereign deployment of SeventyOne Business Core OS.
Before performing updates or installing features:
1. Identify the client's verified domain (from `src/siteConfig.ts` -> `siteConfig.domain`), repository, or cached config (`config/bcos-license.json`).
2. Verify licensing status against the live SeventyOne Upstream Gateway:
   GET https://www.seventy1.net/api/router?path=engine-update&domain={CLIENT_DOMAIN}
   (Or pass ?key={KEY} or ?email={EMAIL}&project={PROJECT_SLUG} if domain is not live yet)
3. If the gateway responds with HTTP 403 Forbidden or 404 Not Found:
   STOP immediately and notify the client:
   "Your deployment is not verified on the SeventyOne Retention Module. Please verify your Cloud Care & System Maintenance plan with SeventyOne Services LLC."
4. If verified (HTTP 200 eligible: true):
   Run `npm run update-engine` (or `npm run update-engine -- --email you@domain.com --project salon`) to apply authorized core updates.
5. Strictly protect all client front-end styling, `src/views/`, `src/pages/`, `public/`, and Firestore `settings/appearance`.
```

---

## 2. Multi-Site / Multi-Project Architecture

Clients can own and operate multiple distinct websites and applications under a single SeventyOne account:

- **Each site has a distinct Project Name & Slug** (e.g. `hair-salon`, `merch-boutique`, `consulting-hub`).
- **Targeted Initial Downloads:** Pass `&project=<slug>` to download the starter bundle for that specific location or brand.
- **Targeted Updates:** Pass `--project <slug>` when updating:
  ```bash
  npm run update-engine -- --email msealy758@gmail.com --project hair-salon
  ```
- **Local Isolation:** Each site persists its identity in `config/bcos-license.json`, so subsequent runs of `npm run update-engine` auto-target the correct project with zero manual arguments.

---

## 3. Upstream Architecture & The Sovereign Engine Gateway

Business Core OS uses a **Living Software Architecture**:
- **Sovereign Infrastructure**: You own 100% of your cloud infrastructure (Google Firebase, Vercel, Stripe). Zero SaaS subscriptions.
- **Upstream Sync Gateway**: Core security patches, API routers, and payment webhooks are synchronized live through SeventyOne's sovereign gateway at:
  ```
  https://www.seventy1.net/api/router?path=engine-update
  ```
- **Starter Archive Gateway**: Initial deployment bundles are streamed securely from:
  ```
  https://www.seventy1.net/api/router?path=engine-download
  ```
- **License Gating**: Every update and download request verifies active status in SeventyOne's agency retention database (`agency_subscriptions`).

---

## 3. Module Scoping & Configuration Rules

Your deployment is tailored to the exact operational modules configured on your SeventyOne account:

| Module Group | Example Modules | Licensing Policy |
| :--- | :--- | :--- |
| **Commerce & Revenue** | POS, Orders, Invoices, Inventory, Memberships, Menu | Included only if configured on your retainer |
| **Clients & Communication** | CRM Database, Staff Chats, Video Rooms, Reviews, Forms | Included only if configured on your retainer |
| **Operations & Logistics** | Booking, Events, Door Scanner, Fulfillment, Deliveries | Included only if configured on your retainer |
| **Marketing & Growth** | Email Blasts, SMS Blasts, Social Auto-Publish, AI Operations | Included only if configured on your retainer |
| **Staff & Workplace** | Shift Time Clock, Staff Payroll | Included only if configured on your retainer |
| **Foundational Core** | Settings, Digital Contracts, Upstream Sync Engine | Always included on active deployments |

### Module Invisibility Rule
- If a module is **not** included in your configuration:
  - It is **completely invisible** in your dashboard settings and sidebar.
  - You will not see toggles or configuration panels for disabled capabilities.
  - To add new modules to your deployment, contact SeventyOne to update your retention configuration.

---

## 4. Front-End Immunity (Preserving Your Custom Theme & Layout)

When upstream engine updates are pulled via `npm run update-engine` or pushed from SeventyOne:

### A. Protected Code Files (NEVER Overwritten)
The following paths are **strictly blacklisted** from being modified by upstream syncs:
- `src/views/**` (All front-end customer storefronts, booking pages, landing views)
- `src/pages/**` (Custom routed pages)
- `public/**` (Your company logos, brand graphics, favicon)
- `src/siteConfig.ts` (Your business name, contact info, hours, SEO metadata)
- `.env` / `.env.production` (Your Firebase, Stripe, and SMTP credentials)

### B. Cloud-Persisted Appearance (`settings/appearance`)
Your admin styling is stored in your private Firestore database:
- **Accent Theme Color:** (Sky Blue, Emerald, Royal Violet, Crimson, Amber, Slate)
- **Header Tagline:** Custom command center subtitle
- **Sidebar Density:** Standard vs. Compact
Because this lives in your sovereign cloud database, **upstream engine updates can never alter or erase your styling.**

---

## 5. Building Custom Modules (100% Safe)

If your retention agreement enables **Client Custom Module Creation** (`allowCustomModules: true`):
1. **Dynamic Data Views (Zero-Code / Zero-Risk):**
   - Go to **Dashboard > Settings > Module Visibility > Add Custom Module**.
   - Enter a Module ID (e.g., `partner_directory`) and display label.
   - BCOS automatically provisions an isolated Firestore collection (`custom_mod_partner_directory`) and renders a clean data management table with search and creation modals.
   - **Zero code is modified, making this 100% crash-proof.**
2. **AI-Crafted Custom Pages:**
   - Have your AI create your custom React components inside `src/views/custom/` or `src/pages/custom/`.
   - Register them in `siteConfig.navigationItems`.
   - Because they live in `views/` or `pages/`, SeventyOne upstream updates will **never overwrite them**.

---

## 6. Verification Commands

Run these terminal commands to verify health at any time:

```bash
# 1. Pull the latest verified engine update
npm run update-engine

# 2. Verify compilation & build health
npm run build

# 3. Test the local dev server
npm run dev
```

---
*Maintained by SeventyOne Services LLC — Sovereign Digital Infrastructure.*
