# AI Operations Copilot: Sovereign Tool Schema & Developer Guide

Welcome to the **Autonomous AI Operations Copilot** guide for the platform. This document provides a complete technical manual, architecture breakdown, and interactive command playbook for administrators, operators, and developers integrating autonomous AI workflows across business modules.

---

## 1. System Architecture

The AI Operations platform operates on a **zero-overhead, serverless architecture** that bridges Google's Gemini 2.5 Flash model directly with Firebase Firestore using authenticated function calling.

```
                      ┌────────────────────────────────────────┐
                      │    Client Dashboard UI                 │
                      │  (AIAutomationModule.tsx)              │
                      └──────────────────┬─────────────────────┘
                                         │  Authenticated POST
                                         │  (Bearer ID Token)
                                         ▼
                      ┌────────────────────────────────────────┐
                      │  Serverless Handler                    │
                      │  (/api/router?path=ai-automation)      │
                      └──────────────────┬─────────────────────┘
                                         │
                 ┌───────────────────────┴───────────────────────┐
                 │                                               │
                 ▼                                               ▼
   ┌───────────────────────────┐                   ┌───────────────────────────┐
   │ 1. Cold-Lead Lead Stager  │                   │ 2. Agentic Copilot Engine │
   │ (Inactivity Scanner)      │                   │ (Gemini 2.5 Function Call)│
   └─────────────┬─────────────┘                   └─────────────┬─────────────┘
                 │                                               │
                 │ Staged Outbox                                 │ Executes Action
                 ▼                                               ▼
   ┌───────────────────────────┐                   ┌───────────────────────────┐
   │ Firestore Review Queue    │                   │ Firestore Modules &       │
   │ (ai_review_queue)         │                   │ Deep-Link Receipts        │
   └───────────────────────────┘                   └───────────────────────────┘
```

### Key Capabilities
1. **Dynamic Administrative Tool Calling**: The Copilot is equipped with sovereign JSON schemas representing every core business module (CRM, Store, Billing, Bookings, Contracts, Content, Events, Messaging, and Settings).
2. **Deterministic Firebase Admin SDK Execution**: Instead of generating speculative advice, the AI executes real mutations against Firestore and third-party gateways (Twilio, Resend, Stripe), returning deep-linked receipt cards.
3. **Safety & Human-in-the-Loop Review**: High-volume lead follow-ups are staged into a persistent Outbox queue (`ai_review_queue`), allowing one-click review, editing, and dispatch.

---

## 2. Complete Tool Catalog & Schemas

The AI Copilot has 15 pre-registered sovereign tools across all platform modules.

| Tool Name | Module | Target Collection | Primary Use Case |
| :--- | :--- | :--- | :--- |
| `create_customer` | CRM & Leads | `customers` | Register new leads, contacts, and prospects |
| `update_customer_status` | CRM & Pipeline | `customers` | Advance deal stages and append timeline notes |
| `create_inventory_item` | Store & Catalog | `inventory` | Add digital goods, services, or physical items |
| `update_inventory_stock` | Store & Inventory | `inventory` | Adjust available warehouse or unit counts |
| `create_discount_code` | Store & Promos | `discounts` | Generate active coupon codes with percentage off |
| `create_invoice_draft` | Billing & Invoicing | `invoices` | Create draft payment invoices with due dates |
| `create_booking` | Bookings & Calendar | `bookings` | Schedule client appointments and consultations |
| `cancel_booking` | Bookings & Calendar | `bookings` | Cancel appointments and release reserved slots |
| `create_contract_draft` | Legal & Contracts | `contracts` | Generate SOWs and agreements ready for e-signature |
| `create_blog_post` | Content & SEO | `blog_posts` | Draft or publish articles with excerpts and tags |
| `create_event` | Events & Tickets | `events` | Publish upcoming webinars, conferences, or workshops |
| `send_sms_message` | SMS & Gateway | `sms_logs` | Transmit instant SMS alerts to any phone number |
| `create_email_campaign` | Marketing Campaigns | `campaigns` | Draft broadcast marketing blasts for target audiences |
| `update_announcement_banner` | Site Settings | `site_settings` | Update top-level alert banner on every public page |
| `trigger_cold_lead_scan` | Lead Automation | `ai_review_queue` | Scan CRM for inactive leads and populate Outbox |

---

### Detailed Tool Specifications

#### 1. `create_customer`
- **Description**: Registers a new customer or sales lead in the CRM.
- **Parameters**:
  - `name` *(string, required)*: Full contact or company name.
  - `email` *(string, required)*: Primary contact email address.
  - `phone` *(string, optional)*: Phone number in E.164 format (`+15551234567`).
  - `notes` *(string, optional)*: Lead notes or referral source.
  - `status` *(string, optional)*: `'lead'` | `'contacted'` | `'active'` | `'inactive'` (default: `'lead'`).
  - `leadScore` *(number, optional)*: Priority score between 0 and 100.
- **Example Prompt**:
  > *"Create a customer named Sarah Vance with email sarah@example.com, phone +15551234567, interested in enterprise consulting with a lead score of 85."*

#### 2. `update_customer_status`
- **Description**: Updates the pipeline stage and adds progress notes to an existing customer record.
- **Parameters**:
  - `customerId` *(string, required)*: Customer ID or exact email address.
  - `status` *(string, required)*: `'lead'` | `'contacted'` | `'negotiation'` | `'active'` | `'churned'`.
  - `notes` *(string, optional)*: Timestamped note explaining the transition.
- **Example Prompt**:
  > *"Update customer sarah@example.com to status active with notes: Signed agreement, initial onboarding scheduled."*

#### 3. `create_inventory_item`
- **Description**: Creates a new product, service, or digital package in the store catalog.
- **Parameters**:
  - `name` *(string, required)*: Product or service title.
  - `price` *(number, required)*: Price in USD (e.g., `199.99`).
  - `type` *(string, optional)*: `'service'` | `'physical'` | `'digital'` (default: `'service'`).
  - `description` *(string, optional)*: Product summary and deliverables.
  - `category` *(string, optional)*: Category name (e.g., `'Consulting'`, `'Development'`).
  - `stockQuantity` *(number, optional)*: Available inventory count.
- **Example Prompt**:
  > *"Add a new service called 1-on-1 Growth Strategy Sprint for $350 in category Consulting with description: 90-minute intensive brand and revenue audit."*

#### 4. `update_inventory_stock`
- **Description**: Updates stock counts and toggles out-of-stock flags for catalog items.
- **Parameters**:
  - `itemId` *(string, required)*: Product ID or exact name.
  - `stockQuantity` *(number, required)*: New available inventory count.
- **Example Prompt**:
  > *"Update inventory stock for item ID prod_123 to 50 units."*

#### 5. `create_discount_code`
- **Description**: Creates a coupon code for customer checkout discounts.
- **Parameters**:
  - `code` *(string, required)*: Uppercase promo code (e.g., `VIP20`).
  - `discountPercent` *(number, required)*: Percentage off (`1` to `100`).
  - `maxUses` *(number, optional)*: Total redemptions permitted.
  - `expiresAt` *(string, optional)*: Expiration date string.
- **Example Prompt**:
  > *"Create a 25% discount code called FLASH25 with max 100 uses valid until next month."*

#### 6. `create_invoice_draft`
- **Description**: Creates a draft invoice with payment links in the billing ledger.
- **Parameters**:
  - `customerName` *(string, required)*: Client billing name.
  - `customerEmail` *(string, required)*: Client billing email.
  - `amount` *(number, required)*: Total invoice balance in USD.
  - `description` *(string, optional)*: Deliverables and line-item breakdown.
  - `dueDate` *(string, optional)*: Due date in `YYYY-MM-DD` format.
- **Example Prompt**:
  > *"Draft an invoice for client Sarah Vance with email sarah@example.com for $750 for Q4 Strategic Advisory, due in 14 days."*

#### 7. `create_booking`
- **Description**: Books an appointment or consultation session on the calendar.
- **Parameters**:
  - `customerName` *(string, required)*: Client name.
  - `customerEmail` *(string, required)*: Client email.
  - `date` *(string, required)*: Appointment date (`YYYY-MM-DD`).
  - `time` *(string, required)*: Appointment time (`HH:mm` format, e.g., `14:30`).
  - `serviceName` *(string, optional)*: Consultation type or title.
  - `notes` *(string, optional)*: Meeting link or intake instructions.
- **Example Prompt**:
  > *"Book an appointment for Alex Rivera with email alex@example.com on 2026-11-20 at 15:30 for Executive Strategy Session."*

#### 8. `cancel_booking`
- **Description**: Cancels a reserved appointment and releases the time slot.
- **Parameters**:
  - `bookingId` *(string, required)*: Firestore booking ID.
  - `reason` *(string, optional)*: Reason for cancellation.
- **Example Prompt**:
  > *"Cancel booking with ID book_987 due to client rescheduling."*

#### 9. `create_contract_draft`
- **Description**: Generates a scope-of-work legal contract ready for e-signature.
- **Parameters**:
  - `clientName` *(string, required)*: Client legal name.
  - `clientEmail` *(string, required)*: Client primary signatory email.
  - `contractTitle` *(string, required)*: Title of the contract.
  - `contractValue` *(number, optional)*: Value in USD.
  - `termsSummary` *(string, optional)*: Payment terms and deliverables.
- **Example Prompt**:
  > *"Create a draft contract for Michael Brown with email michael@brandworks.io for Enterprise Platform Deployment worth $4500 with milestone delivery terms."*

#### 10. `create_blog_post`
- **Description**: Creates a new blog post draft or live article for SEO.
- **Parameters**:
  - `title` *(string, required)*: Article title.
  - `excerpt` *(string, required)*: 1-2 sentence preview for search engines.
  - `content` *(string, required)*: Markdown or HTML article body.
  - `tags` *(string[], optional)*: Array of tag strings.
  - `author` *(string, optional)*: Author name.
- **Example Prompt**:
  > *"Create a blog post titled 'How Autonomous AI Copilots Transform Small Business Efficiency in 2026' with an engaging excerpt and actionable markdown guide."*

#### 11. `create_event`
- **Description**: Schedules a public or private ticketed event or webinar.
- **Parameters**:
  - `title` *(string, required)*: Event name.
  - `date` *(string, required)*: Event date (`YYYY-MM-DD`).
  - `time` *(string, optional)*: Event time (e.g., `18:00 EST`).
  - `location` *(string, optional)*: Venue address or virtual meeting URL.
  - `price` *(number, optional)*: Ticket cost (0 for free).
  - `maxAttendees` *(number, optional)*: Capacity limit.
- **Example Prompt**:
  > *"Create a free virtual masterclass event titled 'Mastering Operations Automation with Gemini' on 2026-12-05 at 13:00 EST on Google Meet with 100 max attendees."*

#### 12. `send_sms_message`
- **Description**: Sends an immediate SMS via the platform's telephony integration.
- **Parameters**:
  - `to` *(string, required)*: Phone number in E.164 format (`+1...`).
  - `message` *(string, required)*: SMS content.
- **Example Prompt**:
  > *"Send an SMS to +15551234567 saying: Hi Sarah, your strategy session documents are ready for your review in the portal."*

#### 13. `create_email_campaign`
- **Description**: Prepares an email marketing campaign blast.
- **Parameters**:
  - `campaignName` *(string, required)*: Internal tracking name.
  - `subject` *(string, required)*: Subject line.
  - `body` *(string, required)*: Email HTML/text body.
  - `audience` *(string, optional)*: `'all'` | `'leads'` | `'customers'` | `'vip'`.
- **Example Prompt**:
  > *"Create an email campaign titled 'Holiday Early Bird 2026' with subject 'Exclusive 25% Off All Services This Week' targeting all leads."*

#### 14. `update_announcement_banner`
- **Description**: Toggles or updates the sitewide announcement banner.
- **Parameters**:
  - `text` *(string, required)*: Message to show across all site pages.
  - `enabled` *(boolean, required)*: `true` to display, `false` to hide.
  - `link` *(string, optional)*: Call-to-action link URL.
- **Example Prompt**:
  > *"Update announcement banner to enabled: true, text: '🎉 Special Announcement: Our Spring 2026 Booking Calendar is Now Open!', link: '/book'"*

#### 15. `trigger_cold_lead_scan`
- **Description**: Scans the CRM database for inactive leads and populates the Outbox.
- **Parameters**:
  - `thresholdHours` *(number, optional)*: Hours of inactivity before flagging (default: 48).
- **Example Prompt**:
  > *"Scan CRM leads for anyone inactive for more than 48 hours and stage personalized re-engagement drafts."*

---

## 3. Developer Guide: Adding New Sovereign Tools

To add a tool for a new module or third-party service, follow these three steps:

### Step 1: Declare the Schema in `api-handlers/_ai-automation.ts`
Add your tool's JSON schema to the `copilotSystemPrompt` tools definition:

```typescript
{
  name: "your_new_tool",
  description: "Accurately describe what this tool accomplishes",
  parameters: {
    type: "OBJECT",
    properties: {
      propertyName: { type: "STRING", description: "Property purpose" }
    },
    required: ["propertyName"]
  }
}
```

### Step 2: Implement the Handler in `api-handlers/_ai-automation.ts`
Add a case in `handleCopilotExecution`:

```typescript
case 'your_new_tool': {
  const docRef = await adminDb.collection('your_collection').add({
    ...call.args,
    createdAt: new Date().toISOString()
  });

  return {
    reply: `Successfully executed your tool. Record ID: ${docRef.id}`,
    executedAction: {
      type: 'your_new_tool',
      label: 'Created New Record',
      id: docRef.id,
      details: call.args,
      link: '/dashboard?tab=your_module_tab'
    }
  };
}
```

### Step 3: Register in UI Playbook (`AIAutomationModule.tsx`)
Add an entry to `PLAYBOOK_TOOLS` in `src/modules/dashboard/AIAutomationModule.tsx`:

```typescript
{
  id: 'your_new_tool',
  module: 'Your Module',
  category: 'your_category',
  name: 'Human Readable Title',
  badge: 'Live Tool',
  description: 'What this tool does...',
  firestoreCollection: 'your_collection',
  parameters: [
    { name: 'propertyName', type: 'string', required: true, description: 'Property purpose' }
  ],
  examplePrompt: 'Tell Copilot to perform the action...'
}
```

---

---

## 4. Security, Human-in-the-Loop Safeguards & Diff Comparisons

### Zero Unsupervised Mutations
To protect production data, the AI Copilot operates with a **strict Human-in-the-Loop requirement**. The Copilot **never commits edits or writes directly to Firebase** without explicit human confirmation.

```
AI Generates Proposal ──► Server Computes Before & After Diff ──► UI Displays Visual Diff Card ──► Human Reviews & Confirms ──► Mutation Written to Firestore
```

1. **Staged Proposals (`stagedProposal`)**: When a tool is triggered (e.g. updating a customer, modifying inventory stock, updating announcement banners, or cancelling bookings), the serverless engine queries the existing Firestore record (`before`), computes the proposed changes (`after`), and packages a structured field-by-field diff:
   ```json
   {
     "proposalId": "prop_1794157890_abc",
     "tool": "update_customer_status",
     "label": "Update Customer Status: Sarah Vance",
     "diff": [
       { "field": "Status", "before": "lead", "after": "active" },
       { "field": "Notes", "before": "Initial inquiry", "after": "Signed contract, onboarding call booked" }
     ],
     "collection": "customers",
     "docId": "sarah@example.com"
   }
   ```
2. **Visual Before vs. After Comparison Table**: The chat interface displays a dedicated **Human Intervention Required** card featuring a color-coded table:
   - **Before (Current)**: Highlighted in red with strikethrough.
   - **After (Proposed)**: Highlighted in bold green with checkmarks.
3. **Interactive Confirmation**: Operators can review the diff and click:
   - `[Confirm & Execute to Firebase]`: Calls `/api/router?path=ai-automation` with action `confirm_staged_proposal` to write the verified mutation to Firestore.
   - `[Cancel / Discard]`: Drops the staged proposal without touching the database.
4. **Authentication Gate**: Every request requires a valid Firebase Bearer ID Token and verifies admin authorization.

---

## 5. Hyper-Personalized AI Follow-Ups via Customer Recorded Information

When the AI scans leads (`scan_cold_leads` or manual follow-ups), it dynamically ingests customer-provided inquiries and scope stored in the CRM:

- **Recorded Scope Fields**: `customRequest`, `request`, `inquiry`, `message`, `projectScope`, `services`, `interests`, `company`, `title`, and `notes`.
- **Context Injection**: The AI prompt mandates that any drafted message (email or SMS) directly acknowledges the client's specific requested services and project details rather than sending generic marketing templates.
- **Dynamic Tag Resolution**: Operators can insert tokens like `{{firstName}}`, `{{company}}`, `{{connectedDate}}`, and `{{customRequest}}` directly into preset templates.

---

## 6. Outbound Leads & Cold Calling Pipeline

To prevent speculative outreach from contaminating paying customer metrics, outbound prospecting is maintained in a dedicated **Outbound Leads & Cold Calling** section:

1. **Independent Collection (`pos_leads`)**: Outbound cold leads are isolated from active CRM clients (`pos_customers`).
2. **Batch Import Function**: Paste raw spreadsheet data or CSV lines (`Name, Phone, Email, Company, Notes`) to instantly generate hundreds of cold calling records with automated column matching.
3. **Outbound Calling Status Workflow**:
   - `Not Called` (Initial stage)
   - `Called - No Answer`
   - `Left Voicemail`
   - `Interested`
   - `Meeting Booked`
   - `Not Interested`
4. **One-Click Promotion to CRM Client**: Once a cold lead expresses interest or books a meeting, click **[Convert to CRM]** to automatically promote the prospect into the official client database with tags `['Outbound Lead', 'Cold Calling Promoted']` and clean lifecycle status.
