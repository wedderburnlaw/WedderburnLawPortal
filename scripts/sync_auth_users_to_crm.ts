import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

// Load service account if available
let serviceAccount: any = null;
const serviceAccountPath = path.join(process.cwd(), 'api', 'firebase-service-account.json');
const legacyAccountPath = path.join(process.cwd(), 'api', 'services-95ecc-6dc61df06753.json');

if (fs.existsSync(serviceAccountPath)) {
  serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
} else if (fs.existsSync(legacyAccountPath)) {
  serviceAccount = JSON.parse(fs.readFileSync(legacyAccountPath, 'utf8'));
}

if (getApps().length === 0) {
  if (serviceAccount) {
    initializeApp({ credential: cert(serviceAccount) });
  } else if (process.env.VITE_FIREBASE_PROJECT_ID) {
    initializeApp({ projectId: process.env.VITE_FIREBASE_PROJECT_ID });
  } else {
    initializeApp();
  }
}

const db = getFirestore();
const auth = getAuth();

async function syncAuthUsersToCRM() {
  console.log("🔍 Scanning all registered Firebase Authentication users...");

  let nextPageToken: string | undefined = undefined;
  let totalScanned = 0;
  let addedCount = 0;
  let updatedCount = 0;

  do {
    const listUsersResult = await auth.listUsers(1000, nextPageToken);
    const users = listUsersResult.users;
    totalScanned += users.length;

    for (const user of users) {
      const email = user.email ? user.email.toLowerCase() : null;
      const customerId = email || user.uid;

      const docRef = db.collection('pos_customers').doc(customerId);
      const docSnap = await docRef.get();

      const creationDate = user.metadata.creationTime ? new Date(user.metadata.creationTime) : new Date();
      const lastLoginDate = user.metadata.lastSignInTime ? new Date(user.metadata.lastSignInTime) : new Date();

      if (!docSnap.exists) {
        // Create new customer record in CRM
        const displayNameParts = (user.displayName || '').trim().split(' ');
        const firstName = displayNameParts[0] || 'Customer';
        const lastName = displayNameParts.slice(1).join(' ') || '';

        await docRef.set({
          firstName,
          lastName,
          email: email || '',
          phone: user.phoneNumber || '',
          totalSpent: 0,
          loyaltyPoints: 0,
          createdAt: creationDate,
          lastLogin: lastLoginDate,
          authUid: user.uid
        });
        console.log(`✅ Added new user to CRM: ${email || user.uid} (${firstName} ${lastName})`);
        addedCount++;
      } else {
        // Update existing record to link authUid and lastLogin
        const existingData = docSnap.data() || {};
        const updates: any = {
          lastLogin: lastLoginDate,
          authUid: user.uid
        };
        if (email && !existingData.email) updates.email = email;
        if (user.phoneNumber && !existingData.phone) updates.phone = user.phoneNumber;

        await docRef.set(updates, { merge: true });
        updatedCount++;
      }
    }

    nextPageToken = listUsersResult.pageToken;
  } while (nextPageToken);

  console.log("\n🎉 Sync Complete!");
  console.log(`- Total Auth Users Scanned: ${totalScanned}`);
  console.log(`- Added to CRM: ${addedCount}`);
  console.log(`- Synced/Updated: ${updatedCount}`);

  process.exit(0);
}

syncAuthUsersToCRM().catch((err) => {
  console.error("❌ Sync Error:", err);
  process.exit(1);
});
