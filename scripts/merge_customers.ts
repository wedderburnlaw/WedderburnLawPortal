import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

// Make sure you have a service account key or default credentials
// Since this is local, we will assume FIREBASE_SERVICE_ACCOUNT is available
// Or we just use default app if VITE_FIREBASE_PROJECT_ID is present

let app;
try {
  app = initializeApp({ projectId: process.env.VITE_FIREBASE_PROJECT_ID });
} catch (e) {
  app = initializeApp();
}
const db = getFirestore(app);

async function mergeCustomers() {
  console.log("Starting customer merge...");
  
  const customersRef = db.collection('pos_customers');
  const snapshot = await customersRef.get();
  
  // Group by lowercase email
  const byEmail: { [email: string]: any[] } = {};
  const noEmail: any[] = [];
  
  snapshot.forEach(doc => {
    const data = doc.data();
    data.id = doc.id;
    if (data.email) {
      const emailLower = data.email.toLowerCase();
      if (!byEmail[emailLower]) byEmail[emailLower] = [];
      byEmail[emailLower].push(data);
    } else {
      noEmail.push(data);
    }
  });

  let mergedCount = 0;
  let deletedCount = 0;
  
  for (const [email, records] of Object.entries(byEmail)) {
    if (records.length > 1 || records[0].id !== email) {
      console.log(`Processing ${email} (${records.length} records)`);
      
      let mergedTotalSpent = 0;
      let mergedLoyaltyPoints = 0;
      let bestFirstName = 'Guest';
      let bestLastName = 'Customer';
      let bestPhone = '';
      let bestTags = new Set<string>();
      let earliestCreatedAt = new Date();
      let latestPurchaseDate = new Date(0);
      let authUid = null;
      let preferredLanguage = 'en';

      records.forEach(rec => {
        mergedTotalSpent += (rec.totalSpent || 0);
        mergedLoyaltyPoints += (rec.loyaltyPoints || 0);
        if (rec.firstName && rec.firstName !== 'Guest') bestFirstName = rec.firstName;
        if (rec.lastName && rec.lastName !== 'Customer') bestLastName = rec.lastName;
        if (rec.phone) bestPhone = rec.phone;
        if (rec.tags) rec.tags.forEach((t: string) => bestTags.add(t));
        if (rec.createdAt && rec.createdAt.toDate && rec.createdAt.toDate() < earliestCreatedAt) earliestCreatedAt = rec.createdAt.toDate();
        if (rec.lastPurchaseDate && rec.lastPurchaseDate.toDate && rec.lastPurchaseDate.toDate() > latestPurchaseDate) latestPurchaseDate = rec.lastPurchaseDate.toDate();
        if (rec.authUid) authUid = rec.authUid;
        if (rec.preferredLanguage) preferredLanguage = rec.preferredLanguage;
      });

      const unifiedData = {
        email,
        firstName: bestFirstName,
        lastName: bestLastName,
        phone: bestPhone,
        totalSpent: mergedTotalSpent,
        loyaltyPoints: mergedLoyaltyPoints,
        tags: Array.from(bestTags),
        createdAt: earliestCreatedAt,
        lastPurchaseDate: latestPurchaseDate,
        preferredLanguage
      };
      if (authUid) (unifiedData as any).authUid = authUid;

      // Save unified record using lowercase email as ID
      await db.collection('pos_customers').doc(email).set(unifiedData, { merge: true });
      mergedCount++;

      // Delete the old duplicate records
      const batch = db.batch();
      records.forEach(rec => {
        if (rec.id !== email) { // Don't delete the new unified ID
          batch.delete(db.collection('pos_customers').doc(rec.id));
          console.log(`- Deleted duplicate ID: ${rec.id}`);
          deletedCount++;
        }
      });
      await batch.commit();
      
      // Update pos_orders pointing to old customerIds
      for (const rec of records) {
        if (rec.id !== email) {
           const ordersSnap = await db.collection('pos_orders').get();
           const orderBatch = db.batch();
           let updatedOrders = 0;
           ordersSnap.forEach(oDoc => {
             if (oDoc.data().customerId === rec.id) {
               orderBatch.update(oDoc.ref, { customerId: email });
               updatedOrders++;
             }
           });
           if (updatedOrders > 0) {
             await orderBatch.commit();
             console.log(`- Updated ${updatedOrders} orders to point to new ID ${email}`);
           }
        }
      }
    }
  }

  console.log(`Done! Merged ${mergedCount} clients and removed ${deletedCount} duplicate entries.`);
  process.exit(0);
}

mergeCustomers().catch(console.error);
