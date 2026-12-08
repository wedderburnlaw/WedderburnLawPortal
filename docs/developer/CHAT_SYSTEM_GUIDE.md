# Comprehensive Setup Guide: Live Chat, Email & Google Chat System

This document is a step-by-step playbook detailing all the manual configurations, credentials, and third-party setups required to make the live chat system function. It explains *why* these steps are necessary and exactly *how* to replicate them from scratch.

## Overview
This system relies on three major external services that require manual user intervention to set up:
1. **Firebase / Firestore:** Handles real-time chat data, active sessions, and admin user roles.
2. **Google Cloud Console (Google Chat API):** Allows our custom bot to send direct messages to staff members.
3. **Gmail (App Passwords):** Allows our serverless backend to send email notifications via Nodemailer.

---

## 1. Firebase & Database Setup

### Why it's needed:
Firebase provides the real-time WebSocket connections necessary for live chat, as well as the authentication system for the admin dashboard.

### How to set it up:
1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a new project.
2. **Enable Authentication:**
   - Go to Authentication > Sign-in method.
   - Enable **Email/Password**.
   - Enable **Google Sign-In**.
3. **Create the Firestore Database:**
   - Go to Firestore Database and click **Create database**.
   - Start in **Production mode**.
   - Choose a region close to your users.
4. **Deploy Security Rules:**
   - Because the widget communicates directly with the database from the browser, strict security rules are required to prevent visitors from reading other people's chats or tampering with the admin dashboard.
   - Navigate to the **Rules** tab in Firestore and deploy the necessary rules that restrict `activeSessions` and `chats` collections based on `request.auth.uid`.
5. **Initialize the First Admin:**
   - By default, nobody has access to the dashboard. You must manually create a document in the `admins` collection with your Google email address as the document ID.
   - Set the document fields: `role: "owner"`, `status: "offline"`. This grants you initial access to the dashboard, from which you can invite other staff.

---

## 2. Google Cloud Console & Google Chat API

### Why it's needed:
Personal Google accounts cannot add custom bots to group "Spaces". To bypass this limitation, we use a **Service Account** to authenticate as a bot and send 1-on-1 Direct Messages to staff members who have subscribed to it.

### How to set it up:
1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Select your Firebase project (Firebase projects are automatically Google Cloud projects).
3. **Enable the API:**
   - Search for **Google Chat API** in the API Library and click **Enable**.
4. **Configure the Chat API Configuration Page:**
   - Name your bot (e.g., "Website Chat Notifier").
   - Set the Avatar URL.
   - Set the bot to **Receive 1:1 messages**.
   - Under **Visibility**, add the specific email addresses of the staff members who should be allowed to interact with the bot.
5. **Create a Service Account:**
   - Go to **IAM & Admin > Service Accounts**.
   - Create a new Service Account (e.g., `chat-bot-service`).
   - Navigate to the "Keys" tab for this service account, click **Add Key > Create new key**, and select **JSON**.
   - Download this JSON file. It must be securely stored in the project repository (e.g., `api/services.json`) or injected via environment variables in production.
6. **Staff Onboarding:**
   - Because you are using a personal Google Workspace/Account, you cannot add test users to an OAuth Consent screen for internal apps. 
   - Instead, all access control is managed directly in the **Google Chat API Configuration page**. Under the **Visibility** setting, simply add the specific email addresses of your staff members.
   - Once their email is added to the visibility list, the staff member must open Google Chat, search for the bot's exact name or email, and send a single direct message (e.g., "Hi"). This opens the 1-on-1 DM space, permanently subscribing them to receive all website chat alerts broadcasted by our backend.

---

## 3. Gmail App Passwords (Nodemailer)

### Why it's needed:
To send fallback email notifications when a chat is started, our serverless backend (`api/chat-notification.ts`) needs to send emails. Standard Google passwords do not work for SMTP authentication due to 2FA restrictions.

### How to set it up:
1. Go to your [Google Account Security Settings](https://myaccount.google.com/security).
2. Ensure **2-Step Verification** is turned on.
3. Search for **App Passwords** in the search bar.
4. Create a new App Password, naming it something like "Vercel Chat App".
5. Google will generate a 16-character password (e.g., `abcd efgh ijkl mnop`).

---

## 4. Environment Variables & Deployment

### Why it's needed:
All of the credentials generated in the previous steps must be securely provided to the hosting provider (Vercel) so the serverless functions can authenticate with Google and Firebase.

### How to set it up:
1. Go to your Vercel Project Settings > **Environment Variables**.
2. Add the following keys:
   - `VITE_FIREBASE_API_KEY`: Found in Firebase Project Settings > General.
   - `VITE_FIREBASE_AUTH_DOMAIN`: Example: `your-project.firebaseapp.com`.
   - `VITE_FIREBASE_PROJECT_ID`: Example: `your-project-123`.
   - `VITE_FIREBASE_STORAGE_BUCKET`: Example: `your-project.appspot.com`.
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`: Found in Firebase Project Settings.
   - `VITE_FIREBASE_APP_ID`: Found in Firebase Project Settings.
   - `EMAIL_USER`: The Gmail address used to send notifications (e.g., `your.email@gmail.com`).
   - `EMAIL_PASS`: The 16-character Google App Password generated in Step 3.
   - `NOTIFICATION_EMAIL`: (Optional) An email or Google Group to send alerts to instead of the sender address.
   - `DASHBOARD_URL`: Your deployed dashboard URL (e.g., `https://yourdomain.com/dashboard`).
   - `SITE_DOMAIN`: The domain name to show in email 'from' field (e.g., `yourdomain.com`).
3. **Trigger a Redeployment:**
   - Vercel requires a fresh deployment for new environment variables to take effect on the serverless functions.

## Summary of Operations
Whenever a user submits a chat message:
1. The React frontend writes the message directly to **Firebase**.
2. The frontend simultaneously triggers a POST request to the **Vercel Serverless Function** (`/api/chat-notification`).
3. The serverless function uses `EMAIL_USER` and `EMAIL_PASS` to send an email via Gmail SMTP.
4. The serverless function reads the local `service-account.json` to authenticate with the **Google Chat API**.
5. The bot lists all active 1-on-1 spaces and broadcasts the message to every staff member who has subscribed to it.
