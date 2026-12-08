# Wedderburn Law website — setup guide

This is the whole website: the original pages (unchanged), the scheduling pages
(`book.html` to book, `manage.html` to reschedule or cancel), the firm dashboard at `/admin/`,
and the server functions in `api/`. It replaces Calendly.

| Piece | Job |
|---|---|
| **Vercel** | Hosts the website and runs the server functions and the reminder job |
| **Firebase (Firestore)** | Keeps every record: meeting types, appointments, contacts, contact requests, email log, activity log |
| **Firebase Authentication** | Lets you sign in to the dashboard with your Microsoft account |
| **Microsoft 365 (Graph)** | Sends every email from info@wedderburnlaw.com, reads your Outlook calendar so nobody can book over it, and adds each appointment (with a Teams link if chosen) to it |

Do the parts in order. Keep a private note (password manager) open for the values marked **SAVE**.
Never paste secrets into email, chat, or the code.

---

## Part 1 — Microsoft Entra: register the app (entra.microsoft.com)

1. **Identity → Applications → App registrations → New registration**
   - Name: `Wedderburn Portal`
   - Supported account types: **Accounts in this organizational directory only**
   - Redirect URI: leave blank for now (added in Part 2, step 6).
   - Click **Register**.
2. On the app's **Overview** page, **SAVE**:
   - *Application (client) ID* → `MS_CLIENT_ID`
   - *Directory (tenant) ID* → `MS_TENANT_ID`
3. **Certificates & secrets → Client secrets → New client secret**
   - Description `Vercel`, expires **24 months**. Copy the **Value** column right away (it is shown once) → **SAVE** as `MS_CLIENT_SECRET`.
   - Put a calendar reminder 2 weeks before it expires to create a new one and update Vercel.
4. **API permissions**: leave only the default *Microsoft Graph → User.Read (Delegated)*.
   **Do not add Mail.Send here** — granting it in Entra would let the app send as *every* mailbox. Step 5 grants it for info@ only.

## Part 1b — Give the app exactly two permissions (Exchange Online PowerShell)

- **Send email as info@** (and no other mailbox).
- **Read and write the calendar of kimberly@** (and no other mailbox) — to see when you're busy and add appointments.

Needs an Exchange/Global admin account. On a Windows PC, open **PowerShell** and run:

```powershell
Install-Module ExchangeOnlineManagement -Scope CurrentUser   # first time only
Connect-ExchangeOnline -UserPrincipalName kimberly@wedderburnlaw.com
```

Find the two IDs in **Entra → Enterprise applications → Wedderburn Portal → Overview**
(use this page, *not* App registrations): *Application ID* and *Object ID*.

```powershell
New-ServicePrincipal -AppId <Application ID> -ObjectId <Object ID> -DisplayName "Wedderburn Portal"

New-ManagementScope -Name "Wedderburn Portal sender" `
  -RecipientRestrictionFilter "PrimarySmtpAddress -eq 'info@wedderburnlaw.com'"

New-ManagementRoleAssignment -App <Application ID> -Role "Application Mail.Send" `
  -CustomResourceScope "Wedderburn Portal sender"

New-ManagementScope -Name "Wedderburn Portal calendar" `
  -RecipientRestrictionFilter "PrimarySmtpAddress -eq 'kimberly@wedderburnlaw.com'"

New-ManagementRoleAssignment -App <Application ID> -Role "Application Calendars.ReadWrite" `
  -CustomResourceScope "Wedderburn Portal calendar"

# Check each: the role should show InScope True for the right mailbox and False for the other
Test-ServicePrincipalAuthorization -Identity <Application ID> -Resource info@wedderburnlaw.com
Test-ServicePrincipalAuthorization -Identity <Application ID> -Resource kimberly@wedderburnlaw.com
```

Teams links: the "Microsoft Teams" location makes a Teams meeting automatically. kimberly@ needs a Teams licence.

The permission can take up to about 2 hours to start working.

---

## Part 2 — Firebase (console.firebase.google.com)

1. **Firestore**: *Build → Firestore Database → Create database* → **Production mode** → location **nam5 (United States)**. The location can't be changed later.
2. **Security rules**: *Firestore → Rules* → replace everything with the contents of `firestore.rules` → **Publish**.
3. **Indexes**: none needed.
4. **Your admin account**: *Firestore → Data → Start collection*
   - Collection ID `admins` → Document ID `kimberly@wedderburnlaw.com` (all lowercase) → field `role` (string) = `owner` → Save.
   - Repeat for anyone else who should use the dashboard.
5. **Web app settings**: *Project settings (gear) → General → Your apps → Add app → Web (`</>`)* → nickname `website` → Register (no Hosting).
   Copy the `firebaseConfig` values and **SAVE** them as one line of JSON → `FIREBASE_WEB_CONFIG`:
   `{"apiKey":"…","authDomain":"…","projectId":"…","storageBucket":"…","messagingSenderId":"…","appId":"…"}`
6. **Microsoft sign-in**: *Build → Authentication → Get started → Sign-in method → Add new provider → Microsoft*
   - Enable; Application ID = `MS_CLIENT_ID`; Application secret = `MS_CLIENT_SECRET`.
   - Copy the **callback URL** shown (`https://<project>.firebaseapp.com/__/auth/handler`) → Save.
   - Back in **Entra → App registrations → Wedderburn Portal → Authentication → Add a platform → Web** → paste that callback URL → Configure.
7. **Authorized domains**: *Authentication → Settings → Authorized domains → Add domain*: `wedderburnlaw.com`, `www.wedderburnlaw.com`, and your Vercel address (e.g. `wedderburn-law.vercel.app`).
8. **Server key**: *Project settings → Service accounts → Generate new private key*. A `.json` file downloads.
   Open it in Notepad, copy **everything** → **SAVE** as `FIREBASE_SERVICE_ACCOUNT`. Then delete the file (and empty the Recycle Bin).

---

## Part 3 — Vercel (vercel.com)

1. **Add New → Project → Import** the `WedderburnLawPortal` GitHub repository.
2. **Root Directory: `site`** (important). Framework Preset: **Other**. Leave Build and Output settings empty.
3. **Environment Variables** (all environments):

| Name | Value |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | the whole service-account JSON (Part 2.8) |
| `FIREBASE_WEB_CONFIG` | the one-line JSON (Part 2.5) |
| `MS_TENANT_ID` | from Part 1.2 |
| `MS_CLIENT_ID` | from Part 1.2 |
| `MS_CLIENT_SECRET` | from Part 1.3 |
| `MAIL_SENDER` | `info@wedderburnlaw.com` |
| `MAIL_NOTIFY` | where office alerts go (e.g. `kimberly@wedderburnlaw.com`) |
| `SITE_URL` | `https://wedderburnlaw.com` (use the vercel.app address until the domain moves) |
| `CRON_SECRET` | a long random password you make up (16+ characters) |
| `CRON_INTERVAL_MIN` | `1440` on the Hobby plan (job runs once a day). `15` once you move to Pro and change `vercel.json` (see below) |
| `MAIL_MODE` | optional; `log` = record emails without sending (testing only) |

4. **Deploy.** After changing any variable later, use *Deployments → ⋯ → Redeploy*.

**Reminders.** The reminder job is in `vercel.json`. On the free Hobby plan it can only run once a day
(`0 13 * * *` = about 8 AM Eastern), so each client gets their "1 day before" reminder that morning
(up to a day early) and shorter reminders such as "1 hour before" can't be sent.
For Calendly-style timing (e.g. exactly 24 hours and 1 hour before): move to Vercel **Pro**, change the
schedule in `vercel.json` to `*/15 * * * *`, set `CRON_INTERVAL_MIN` to `15`, and redeploy.
Vercel's Hobby plan is meant for personal, non-commercial use, so a law-firm site will likely need Pro anyway.

## Part 4 — First test (on the vercel.app address)

1. Open `/admin/` → **Sign in with Microsoft** → kimberly@.
2. **Meeting types → Add my Calendly meeting types.** Open each one and set its real hours, Zoom link, and the New York address. Types marked *Secret link* don't show on the public page; share their link directly (as with Calendly).
3. **Availability & settings → Send test email.** Check it arrives from info@.
4. **Test the Outlook connection.** When it says *Connected*, tick **Check Outlook and add appointments to it** → **Save settings**.
5. Put a test event in your Outlook calendar tomorrow at 10 AM. Open `/book.html`, choose a meeting type: 10 AM tomorrow must not be offered.
6. Book a time with your personal email. Check: confirmation email with calendar file, office notice to `MAIL_NOTIFY`, the appointment in your Outlook calendar, and on the dashboard.
7. In the confirmation email click **Reschedule or cancel** → move it → Outlook and the dashboard update, and both of you get an email. Then cancel it the same way.
8. Home page → **Request Consultation** form → check **Contact requests** and both emails.
9. Reminders, now: `curl -H "Authorization: Bearer <CRON_SECRET>" https://<your-site>/api/cron/reminders`

If an email fails, **Email log** shows Microsoft's reason. If Outlook fails, the appointment shows a red note on the dashboard.

## Part 5 — Point wedderburnlaw.com at Vercel (last)

*Vercel → Project → Settings → Domains → Add* `wedderburnlaw.com` and `www.wedderburnlaw.com`, then add the DNS records Vercel shows
at whoever runs the domain's DNS today (Cloudflare). Do this only after Part 4 works. Then set `SITE_URL` to `https://wedderburnlaw.com` and redeploy.

Last: replace Calendly links (email signature, website buttons, social profiles) with
`https://wedderburnlaw.com/book.html` or a meeting type's own link (Meeting types → Copy link).
Cancel Calendly only after your existing Calendly appointments have passed.

---

## What gets recorded (Firestore collections)

| Collection | One document per… |
|---|---|
| `meetingTypes` | meeting type: name, link, length, locations, weekly hours, date-specific hours, buffers, notice, limits, questions, reminders |
| `settings/scheduling` | Outlook on/off, calendar mailbox, days off for all meeting types |
| `bookings` | appointment: client, time, location, answers, status (confirmed / completed / no-show / cancelled), Outlook event, reminders sent, reschedule history, private notes |
| `scheduleLocks` | internal: makes two people booking the same time at once take turns, so only one gets it |
| `contacts` | person (keyed by email), across appointments and contact requests |
| `inquiries` | contact request from the home-page form |
| `emailLog` | email attempt (to, type, subject, sent/failed, Microsoft's error if any) |
| `activity` | action (who, what, when) |
| `admins` | dashboard user (added by hand in the console only) |

Keep these records to scheduling and contact details. The booking page asks clients not to include confidential details.
