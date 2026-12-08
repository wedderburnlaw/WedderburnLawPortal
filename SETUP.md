# Wedderburn Law website — setup guide

Follow the steps in order. Each step says **where to go**, **what to click**, and **what to do with what you copy**.

---

## The golden rule for secrets

You will collect **7 values**. Each one goes into **Vercel → your project → Settings → Environment Variables** — and nowhere else
(one of them also goes into one Firebase screen, as noted).

- Keep them in your password manager while you work (e.g. a secure note called "Website setup").
- **Never** paste them into email, chat (including this chat), a document, or the code on GitHub.

| # | Name in Vercel | Secret? | Where you get it | Step |
|---|---|---|---|---|
| 1 | `MS_TENANT_ID` | no | Microsoft Entra → your app → Overview → *Directory (tenant) ID* | A2 |
| 2 | `MS_CLIENT_ID` | no | Microsoft Entra → your app → Overview → *Application (client) ID* | A2 |
| 3 | `MS_CLIENT_SECRET` | **YES** | Microsoft Entra → your app → Certificates & secrets → *Value* | A3 |
| 4 | `FIREBASE_WEB_CONFIG` | no | Firebase → Project settings → Your apps → *firebaseConfig* | C5 |
| 5 | `FIREBASE_SERVICE_ACCOUNT` | **YES** | Firebase → Project settings → Service accounts → downloaded file | C8 |
| 6 | `CRON_SECRET` | **YES** | You make it up (see D3) | D3 |
| 7 | `MAIL_SENDER`, `MAIL_NOTIFY`, `SITE_URL`, `CRON_INTERVAL_MIN` | no | You type them (see D3) | D3 |

`MS_CLIENT_SECRET` (#3) is the only one that also goes in a second place: Firebase's Microsoft sign-in screen (step C6).

---

## Part A — Microsoft Entra (register the website as an app)

Sign in as **kimberly@wedderburnlaw.com** (you need to be a Global Administrator).

**A1. Create the app** *(you have done this if you already have the Application ID)*
1. Go to **https://entra.microsoft.com**
2. Left menu: **Identity** → **Applications** → **App registrations** → **+ New registration** (top).
3. Name: `Wedderburn Portal`
4. Supported account types: **Accounts in this organizational directory only (Single tenant)**
5. Redirect URI: leave empty. Click **Register**.

**A2. Copy two IDs**
1. You land on the app's **Overview** page. (To get back later: App registrations → *All applications* → **Wedderburn Portal**.)
2. Copy **Application (client) ID** → password manager as `MS_CLIENT_ID`.
3. Copy **Directory (tenant) ID** → password manager as `MS_TENANT_ID`.

**A3. Create the client secret** *(a password for the website)*
1. In the app's left menu: **Certificates & secrets** → tab **Client secrets** → **+ New client secret**.
2. Description: `Vercel`. Expires: **730 days (24 months)**. Click **Add**.
3. A row appears with two long codes. Copy the one under **Value** (not "Secret ID").
   It is shown **only now** — if you leave the page without copying it, delete it and make a new one.
4. Save it in the password manager as `MS_CLIENT_SECRET`.
5. Put a calendar reminder for 23 months from today: "Renew website client secret" (repeat A3, then update it in Vercel, D4).

**A4. Permissions: do nothing here.** Leave **API permissions** as it is (*User.Read*). Do **not** add Mail.Send or Calendars there —
that would let the app use *every* mailbox. Part B gives it access to just two mailboxes.

---

## Part B — Exchange Online: allow the app to use exactly two mailboxes

This lets the website **send email as info@** and **read/write kimberly@'s calendar** — nothing else.

**B1. Get the two IDs Exchange needs** (different page from A2)
1. Entra left menu: **Identity** → **Applications** → **Enterprise applications** → click **Wedderburn Portal**.
2. On its **Overview** copy **Application ID** (same as `MS_CLIENT_ID`) and **Object ID** (this one is different — just for step B2; not secret).

**B2. Run the commands** (Windows)
1. Click **Start**, type `PowerShell`, open **Windows PowerShell**.
2. Paste these lines one at a time (press Enter after each). Answer **Y** / **A** if asked.

```powershell
Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
Install-Module ExchangeOnlineManagement -Scope CurrentUser
Connect-ExchangeOnline -UserPrincipalName kimberly@wedderburnlaw.com
```
A Microsoft sign-in window opens — sign in. Then paste the block below, **after replacing**
`APP-ID` (both places it appears) with your Application ID and `OBJECT-ID` with the Object ID from B1:

```powershell
New-ServicePrincipal -AppId APP-ID -ObjectId OBJECT-ID -DisplayName "Wedderburn Portal"

New-ManagementScope -Name "Wedderburn Portal sender" -RecipientRestrictionFilter "PrimarySmtpAddress -eq 'info@wedderburnlaw.com'"
New-ManagementRoleAssignment -App APP-ID -Role "Application Mail.Send" -CustomResourceScope "Wedderburn Portal sender"

New-ManagementScope -Name "Wedderburn Portal calendar" -RecipientRestrictionFilter "PrimarySmtpAddress -eq 'kimberly@wedderburnlaw.com'"
New-ManagementRoleAssignment -App APP-ID -Role "Application Calendars.ReadWrite" -CustomResourceScope "Wedderburn Portal calendar"
```

**B3. Check it**
```powershell
Test-ServicePrincipalAuthorization -Identity APP-ID -Resource info@wedderburnlaw.com
Test-ServicePrincipalAuthorization -Identity APP-ID -Resource kimberly@wedderburnlaw.com
```
For info@ you should see **Mail.Send … InScope True**; for kimberly@ **Calendars.ReadWrite … InScope True**.
It can take **up to 2 hours** before Microsoft actually allows it — that's normal. Close PowerShell.

---

## Part C — Firebase (database and dashboard sign-in)

Go to **https://console.firebase.google.com** and click your project.

**C1. Create the database**
1. Left menu: **Build** → **Firestore Database** → **Create database**.
2. Location: **nam5 (United States)** → Next. (Can't be changed later.)
3. Choose **Start in production mode** → **Create**.

**C2. Paste the security rules**
1. Still in Firestore Database, open the **Rules** tab.
2. Delete everything in the box. Open `firestore.rules` from the GitHub repo
   (https://github.com/wedderburnlaw/WedderburnLawPortal/blob/main/firestore.rules → click the **Copy raw file** icon), paste it in.
3. Click **Publish**.

**C3. Make yourself the dashboard admin**
1. Firestore Database → **Data** tab → **+ Start collection**.
2. Collection ID: `admins` → **Next**.
3. Document ID: `kimberly@wedderburnlaw.com` (all lowercase).
4. Field: `role` · Type: string · Value: `owner` → **Save**.

**C4. (Nothing to do for indexes.)**

**C5. Get the web settings** → becomes `FIREBASE_WEB_CONFIG`
1. Click the **gear icon** (top left, next to "Project Overview") → **Project settings** → **General** tab.
2. Scroll to **Your apps**. If there's no web app yet, click the **`</>`** (Web) icon, nickname `website`,
   leave "Firebase Hosting" **unticked**, click **Register app**.
3. Under **SDK setup and configuration**, choose **Config**. You'll see a block starting `const firebaseConfig = {`.
4. Copy that whole block (from `const` to `};`) → password manager as `FIREBASE_WEB_CONFIG`. Paste it into Vercel exactly as copied.

**C6. Turn on Microsoft sign-in for the dashboard**
1. Left menu: **Build** → **Authentication** → **Get started** (first time) → **Sign-in method** tab → **Add new provider** → **Microsoft**.
2. Switch **Enable** on.
3. **Application ID**: your `MS_CLIENT_ID`. **Application secret**: your `MS_CLIENT_SECRET` *(the one secret that goes in two places)*.
4. Below, copy the **callback URL** (looks like `https://YOUR-PROJECT.firebaseapp.com/__/auth/handler`). Click **Save**.
5. Back in **Entra** → App registrations → **Wedderburn Portal** → left menu **Authentication** → **+ Add a platform** → **Web** →
   paste that callback URL into **Redirect URIs** → **Configure**.

**C6b. (Optional) Also allow Google and email/password sign-in**
1. Firebase → **Build** → **Authentication** → **Sign-in method** → **Add new provider** → **Google** → **Enable** →
   *Support email*: pick your address → **Save**.
2. **Add new provider** → **Email/Password** → switch on **Email/Password** (leave "Email link" off) → **Save**.
3. To give someone an email/password login: **Authentication** → **Users** → **Add user** → their email and a temporary password.
   They can then use **Forgot or set your password** on the dashboard to choose their own.
4. Whatever the sign-in method, the person's email must also be in the `admins` collection (C3), or they can't get in.
   Google and email/password sign-ins must confirm their address the first time (the dashboard emails them a link).

**C7. Allow your website addresses**
1. Firebase → **Authentication** → **Settings** tab → **Authorized domains** → **Add domain**.
2. Add `wedderburnlaw.com`, then `www.wedderburnlaw.com`. After Part D you'll also add your Vercel address (D5).

**C8. Get the server key** → becomes `FIREBASE_SERVICE_ACCOUNT`
1. **Gear icon** → **Project settings** → **Service accounts** tab → **Generate new private key** → **Generate key**.
2. A file like `your-project-firebase-adminsdk-xxxx.json` downloads to your Downloads folder.
3. Right-click it → **Open with** → **Notepad**. Press **Ctrl+A** then **Ctrl+C** (copies everything, from `{` to `}`).
4. Paste into the password manager as `FIREBASE_SERVICE_ACCOUNT`.
5. Close Notepad, **delete the file**, and empty the Recycle Bin. (If it's ever exposed, come back here and generate a new one.)

---

## Part D — Vercel (put the site online and enter the secrets)

**D1. Import the project**
1. Go to **https://vercel.com** → **Add New…** (top right) → **Project**.
2. Under **Import Git Repository**, find **WedderburnLawPortal** → **Import**.
   (Not listed? Click **Adjust GitHub App Permissions** and give Vercel access to that repository.)

**D2. On the "Configure Project" screen**
- **Framework Preset**: `Other`
- **Root Directory**: leave as `./`
- **Build and Output Settings**: leave everything empty.
- Do **not** click Deploy yet — open **Environment Variables** on the same screen (D3).

**D3. Enter the environment variables** — this is where the secrets go.
For each row: type the **Key**, paste the **Value**, click **Add**. Paste values exactly, with no quotes added.

| Key | Value |
|---|---|
| `MS_TENANT_ID` | from A2 |
| `MS_CLIENT_ID` | from A2 |
| `MS_CLIENT_SECRET` | from A3 |
| `FIREBASE_WEB_CONFIG` | from C5 (the whole `const firebaseConfig = {…};` block) |
| `FIREBASE_SERVICE_ACCOUNT` | from C8 (the whole file contents, `{` … `}`) |
| `MAIL_SENDER` | `info@wedderburnlaw.com` |
| `MAIL_NOTIFY` | `kimberly@wedderburnlaw.com` (where new-appointment alerts go) |
| `SITE_URL` | `https://wedderburnlaw.com` |
| `CRON_INTERVAL_MIN` | `1440` |
| `CRON_SECRET` | make up a long password (20+ letters and numbers, no spaces) — your password manager's generator is ideal |

Then click **Deploy**. Wait for "Congratulations". Your test address will look like `https://wedderburn-law-portal.vercel.app`.

**D4. Changing a value later**
Vercel → click your project → **Settings** (top) → **Environment Variables** (left) → find the key → **⋯** → **Edit** → Save.
Then **Deployments** (top) → the newest one → **⋯** → **Redeploy**. Changes only take effect after a redeploy.

**D5. Finish the Firebase list**
Copy your Vercel address (without `https://`, e.g. `wedderburn-law-portal.vercel.app`) and add it in Firebase →
Authentication → Settings → **Authorized domains** (as in C7). Until the real domain is moved (Part F), also set `SITE_URL`
to `https://` + that address (D4) so email links point to the working site.

---

## Part E — First test (on the vercel.app address)

1. Open `https://YOUR-VERCEL-ADDRESS/admin/` → **Sign in with Microsoft** → kimberly@ (or Google / email if you set those up in C6b).
2. **Meeting types** → **Add my Calendly meeting types**. Open each → set the real hours, Zoom link, and New York address → **Save meeting type**.
   *Secret link* types don't show on the public page; share their link (**Copy link**), as with Calendly.
3. **Availability & settings** → **Send test email** → check your inbox (it should come from info@).
4. Same page → **Test the Outlook connection**. When it says *Connected* (may take up to 2 hours after Part B),
   tick **Check Outlook and add appointments to it** → **Save settings**.
5. Add a test event in your Outlook calendar tomorrow 10–11 AM. Open `/book.html`, pick a meeting type: 10 AM tomorrow must not be offered.
6. Book a time using a personal email. Check: confirmation email with calendar file, an alert to kimberly@, the appointment in Outlook, and on the dashboard.
7. In the confirmation email click **Reschedule or cancel** → move it → Outlook and the dashboard update and both of you get emails. Then cancel it.
8. Home page → **Request Consultation** form → check **Contact requests** and both emails.

Something failed? **Email log** shows Microsoft's reason for any email; an appointment Outlook rejected shows a red note on **Appointments**.

---

## Part F — Use your real address (last)

1. Vercel → project → **Settings** → **Domains** → add `wedderburnlaw.com` and `www.wedderburnlaw.com`.
2. Vercel shows DNS records. Add them where your domain's DNS is managed today (Cloudflare) — or ask me to walk you through it.
3. When Vercel shows both domains as **Valid**, set `SITE_URL` back to `https://wedderburnlaw.com` and redeploy (D4).
4. Replace Calendly links (email signature, website buttons, social profiles) with `https://wedderburnlaw.com/book.html`
   or a meeting type's own link. Cancel Calendly after your existing Calendly appointments have passed.

---

## Reminders: free plan vs Pro

On Vercel's free **Hobby** plan the reminder job runs once a day (about 8 AM Eastern), so clients get the "1 day before" reminder that
morning (up to a day early) and "1 hour before" reminders can't be sent. For exact timing: upgrade to **Pro**, change the schedule in
`vercel.json` to `*/15 * * * *`, set `CRON_INTERVAL_MIN` to `15`, redeploy. Hobby is meant for non-commercial use, so a law firm likely needs Pro anyway.

---

## What gets recorded in Firebase

| Collection | One record per… |
|---|---|
| `meetingTypes` | meeting type: name, link, length, locations, weekly and date-specific hours, buffers, notice, limits, questions, reminders |
| `settings/scheduling` | Outlook on/off, calendar mailbox, days off |
| `bookings` | appointment: client, time, location, answers, status, Outlook event, reminders sent, reschedule history, private notes |
| `scheduleLocks` | internal — stops two people booking the same time at once |
| `contacts` | person, across appointments and contact requests |
| `inquiries` | contact request from the home-page form |
| `emailLog` | email sent (or failed, with Microsoft's reason) |
| `activity` | who did what, when |
| `admins` | dashboard user (added by hand in Firebase only) |
