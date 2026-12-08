import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';
import { getAdminDb } from './utils/firebaseAdmin.js';

function getServiceAccount() {
  try {
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      try {
        return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
      } catch (e) {
        return JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT, 'base64').toString('utf8'));
      }
    }
    const localPath = path.join(process.cwd(), 'api', 'firebase-service-account.json');
    if (fs.existsSync(localPath)) {
      return JSON.parse(fs.readFileSync(localPath, 'utf8'));
    }
  } catch (e) {
    console.error("Failed to load service account credentials:", e);
  }
  return null;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const db = getAdminDb();
    const serviceAccount = getServiceAccount();
    const spreadsheetId = '1NlDwZRKjEa6WoUonN_7ILqr5wrKegzS6I6r7vNEkLXU';

    // Authenticate with Google
    const auth = new google.auth.GoogleAuth({
      credentials: serviceAccount,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    const sheets = google.sheets({ version: 'v4', auth });

    // Ensure tabs exist
    const spreadsheet = await sheets.spreadsheets.get({ spreadsheetId });
    const existingSheets = spreadsheet.data.sheets?.map(s => s.properties?.title) || [];
    const requiredSheets = ['Customers', 'Orders', 'Inventory'];
    
    const requests: any[] = [];
    requiredSheets.forEach(title => {
      if (!existingSheets.includes(title)) {
        requests.push({
          addSheet: { properties: { title } }
        });
      }
    });

    if (requests.length > 0) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: { requests }
      });
    }

    // --- Sync Customers ---
    const customersSnap = await db.collection('customers').get();
    const customersData: any[][] = [['ID (Email)', 'First Name', 'Last Name', 'Phone', 'Created At', 'Lifetime Spend']];
    customersSnap.forEach(doc => {
      const data = doc.data();
      customersData.push([
        doc.id,
        data.firstName || '',
        data.lastName || '',
        data.phone || '',
        data.createdAt ? new Date(data.createdAt.toMillis()).toLocaleString() : '',
        data.lifetimeSpend || 0
      ]);
    });
    
    // Clear previous data before updating to avoid leftover rows
    await sheets.spreadsheets.values.clear({ spreadsheetId, range: 'Customers!A:Z' });
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: 'Customers!A1',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: customersData }
    });

    // --- Sync Orders ---
    const ordersSnap = await db.collection('orders').get();
    const ordersData: any[][] = [['Order ID', 'Customer Email', 'Status', 'Total', 'Created At']];
    ordersSnap.forEach(doc => {
      const data = doc.data();
      ordersData.push([
        doc.id,
        data.customerEmail || data.email || '',
        data.status || '',
        data.total || 0,
        data.createdAt ? new Date(data.createdAt.toMillis()).toLocaleString() : ''
      ]);
    });

    await sheets.spreadsheets.values.clear({ spreadsheetId, range: 'Orders!A:Z' });
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: 'Orders!A1',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: ordersData }
    });

    // --- Sync Inventory ---
    const inventorySnap = await db.collection('inventory').get();
    const inventoryData: any[][] = [['Item ID', 'Name', 'Category', 'Stock', 'Price']];
    inventorySnap.forEach(doc => {
      const data = doc.data();
      inventoryData.push([
        doc.id,
        data.name || '',
        data.category || '',
        data.stock || 0,
        data.price || 0
      ]);
    });

    await sheets.spreadsheets.values.clear({ spreadsheetId, range: 'Inventory!A:Z' });
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: 'Inventory!A1',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: inventoryData }
    });

    return res.status(200).json({ success: true, message: 'Sync completed successfully' });
  } catch (error: any) {
    console.error('Google Sheets Sync Error:', error);
    return res.status(500).json({ error: error.message || 'Failed to sync to Google Sheets' });
  }
}
