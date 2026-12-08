import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

let serviceAccount = null;
if (process.env.FIREBASE_SERVICE_ACCOUNT) {
  try {
    serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  } catch (e) {
    try {
      serviceAccount = JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT, 'base64').toString('utf8'));
    } catch (e2) {}
  }
}

if (!serviceAccount) {
  const candidatePaths = [
    path.join(process.cwd(), 'api', 'firebase-service-account.json'),
    path.join(process.cwd(), 'firebase-service-account.json'),
  ];
  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      try {
        serviceAccount = JSON.parse(fs.readFileSync(p, 'utf8'));
        break;
      } catch (err) {}
    }
  }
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

async function run() {
  const args = process.argv.slice(2);
  const emailInput = args[0] || process.env.OWNER_EMAIL || process.env.BUSINESS_EMAIL;
  const nameInput = args[1] || 'Owner';
  const passwordInput = args[2] || 'ChangeMe123!@#';

  if (!emailInput) {
    console.error('❌ Error: Please provide an email address.');
    console.log('Usage: node scripts/seed-owner.mjs <owner-email> [displayName] [temporaryPassword]');
    process.exit(1);
  }

  const email = emailInput.trim().toLowerCase();
  console.log(🚀 Seeding Sovereign Owner account for: ...);

  // 1. Ensure user exists in Firebase Authentication
  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    console.log(`✅ Existing Firebase Auth user found (UID: ${userRecord.uid})`);
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      console.log('Creating new user in Firebase Auth with temporary password...');
      userRecord = await auth.createUser({
        email: email,
        password: passwordInput,
        displayName: nameInput,
        emailVerified: true
      });
      console.log(`✅ Auth user created successfully (UID: ${userRecord.uid})`);
    } else {
      throw err;
    }
  }

  // 2. Set Firestore 'admins' document
  await db.collection('admins').doc(email).set({
    email: email,
    role: 'owner',
    displayName: nameInput || userRecord.displayName || 'Owner',
    status: 'offline',
    requiresPasswordChange: false,
    createdAt: new Date().toISOString()
  }, { merge: true });

  console.log('\n🎉 SUCCESS! Owner account is ready.');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('👑 Role:         Owner (Full Master Permissions)');
  console.log(`📧 Email:        ${email}`);
  console.log(`👤 Name:         ${nameInput || userRecord.displayName || 'Owner'}`);
  console.log('🔑 Login at:     /login or /portal');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

run().catch((err) => {
  console.error('❌ Failed to seed owner:', err.message);
  process.exit(1);
});
