import { collection, getDocs, doc, writeBatch, setDoc } from 'firebase/firestore';
import { db } from './firebase';

export async function executeMerge() {
  console.log("Starting customer merge...");
  
  const customersRef = collection(db, 'pos_customers');
  const snapshot = await getDocs(customersRef);
  
  // Group by lowercase email
  const byEmail: { [email: string]: any[] } = {};
  const noEmail: any[] = [];
  
  snapshot.forEach(docSnap => {
    const data = docSnap.data();
    data.id = docSnap.id;
    if (data.email) {
      const emailLower = data.email.trim().toLowerCase();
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
      let combinedNotes = '';
      let earliestCreatedAt = new Date();
      let latestPurchaseDate = new Date(0);
      let authUid = null;
      let preferredLanguage = 'en';

      records.forEach(rec => {
        mergedTotalSpent = Math.max(mergedTotalSpent, rec.totalSpent || 0);
        mergedLoyaltyPoints = Math.max(mergedLoyaltyPoints, rec.loyaltyPoints || 0);
        if (rec.firstName && rec.firstName !== 'Guest' && rec.firstName !== 'Visitor') bestFirstName = rec.firstName;
        if (rec.lastName && rec.lastName !== 'Customer') bestLastName = rec.lastName;
        if ((!bestFirstName || bestFirstName === 'Guest') && rec.name) {
          const parts = rec.name.split(' ');
          bestFirstName = parts[0] || 'Guest';
          bestLastName = parts.slice(1).join(' ') || '';
        }
        if (rec.phone) bestPhone = rec.phone;
        if (rec.tags) rec.tags.forEach((t: string) => bestTags.add(t));
        if (rec.source && rec.source.toLowerCase().includes('chat')) bestTags.add('Live Chat');
        if (rec.notes && !combinedNotes.includes(rec.notes.trim())) {
          combinedNotes = combinedNotes ? `${combinedNotes}\n${rec.notes.trim()}` : rec.notes.trim();
        }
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
        notes: combinedNotes,
        createdAt: earliestCreatedAt,
        lastPurchaseDate: latestPurchaseDate,
        preferredLanguage
      };
      if (authUid) (unifiedData as any).authUid = authUid;

      // Save unified record using lowercase email as ID
      await setDoc(doc(db, 'pos_customers', email), unifiedData, { merge: true });
      mergedCount++;

      // Delete the old duplicate records
      const batch = writeBatch(db);
      records.forEach(rec => {
        if (rec.id !== email) { // Don't delete the new unified ID
          batch.delete(doc(db, 'pos_customers', rec.id));
          console.log(`- Deleted duplicate ID: ${rec.id}`);
          deletedCount++;
        }
      });
      await batch.commit();
      
      // Update pos_orders pointing to old customerIds
      for (const rec of records) {
        if (rec.id !== email) {
           const ordersSnap = await getDocs(collection(db, 'pos_orders'));
           const orderBatch = writeBatch(db);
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
  return { mergedCount, deletedCount };
}
