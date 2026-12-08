import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import fs from "fs";
import path from "path";

const saPath = path.join(process.cwd(), "api", "firebase-service-account.json");
const serviceAccount = JSON.parse(fs.readFileSync(saPath, "utf8"));

if (getApps().length === 0) {
  initializeApp({ credential: cert(serviceAccount) });
}
const db = getFirestore();

const masterProduct = {
  id: "bcos-master",
  name: "Business Core OS Base Setup",
  price: 100.00,
  category: "BCOS Setup",
  stock: 999,
  allowOversell: true,
  deliveryAvailable: false,
  description: "The essential Business Core OS foundation. Includes your customized UI/UX design framework, tailored landing pages, static assets configuration, standard domain/hosting setup, and dedicated 100% In-House Sovereign Cloud Data Vault.",
  modules: [
    {
      id: "bcos-discovery",
      name: "Discovery & Business Needs Analysis",
      category: "BCOS Setup",
      price: 175.00,
      description: "Deep dive consulting to map out your operational workflows before development begins."
    },
    {
      id: "bcos-assets",
      name: "Asset Collection & Brand Integration",
      category: "BCOS Setup",
      price: 125.00,
      description: "Professional integration of your logos, color schemes, and digital assets into the platform."
    },
    {
      id: "bcos-config",
      name: "Domain, Server & Staging Configuration",
      category: "BCOS Setup",
      price: 150.00,
      description: "Advanced domain routing, SSL setup, and private staging environments."
    },
    {
      id: "bcos-cloud-vault",
      name: "Sovereign Cloud Data Infrastructure & Private Vault",
      category: "BCOS Setup",
      price: 0.00,
      isFree: true,
      description: "100% In-House Private Google Firebase Firestore, Auth, and Storage data vault owned completely by you with zero SaaS subscription fees."
    },
    {
      id: "bcos-crm",
      name: "CRM & Customer Portal Module",
      category: "BCOS Modules",
      price: 250.00,
      description: "A fully integrated Customer Relationship Management system, self-service client account portal, smart NFC contact card, and customer profiles.",
      subscriptionText: "Include $50/mo Maintenance Retainer"
    },
    {
      id: "bcos-pos",
      name: "POS, Financial & Unified Payments Module",
      category: "BCOS Modules",
      price: 200.00,
      description: "Touch-optimized point-of-sale register, hardware-free Tap to Pay on Phone, merchant processor connection (Stripe, Square), direct bank deposit routing, and regional sales tax rules."
    },
    {
      id: "bcos-inventory",
      name: "Inventory & Fulfillment Module",
      category: "BCOS Modules",
      price: 200.00,
      description: "Real-time stock tracking, webcam & scanner gun barcode scanning, and dedicated warehouse order fulfillment queue."
    },
    {
      id: "bcos-booking",
      name: "Booking & Event Management Module",
      category: "BCOS Modules",
      price: 150.00,
      description: "2-way Google Calendar appointment booking, ticketed events with QR passes, door scanner, and dynamic intake forms."
    },
    {
      id: "bcos-dispatch",
      name: "Driver Dispatch & Delivery Module",
      category: "BCOS Modules",
      price: 200.00,
      description: "Manage fleet deliveries with mobile driver app, photo proof-of-delivery, live customer tracking map, and Shippo postage."
    },
    {
      id: "bcos-timeclock",
      name: "Employee Timeclock & Payroll Module",
      category: "BCOS Modules",
      price: 125.00,
      description: "Mobile employee time tracking with PINs, shift management, and automated timesheet payroll wage calculation."
    },
    {
      id: "bcos-subscriptions",
      name: "Subscriptions & Memberships Module",
      category: "BCOS Modules",
      price: 150.00,
      description: "Create recurring revenue streams with tiered memberships, paywalled media/video streaming, and digital invoices.",
      subscriptionText: "Include $75/mo Enterprise Support"
    },
    {
      id: "bcos-marketing",
      name: "Marketing Automation (Email/SMS/Chat) Module",
      category: "BCOS Modules",
      price: 125.00,
      description: "Trigger automated email and SMS campaigns, 2-way live website chat with SMS phone routing, social scheduler, and Google review gate."
    }
  ]
};

async function reseed() {
  try {
    console.log("Saving master BCOS product with Sovereign Cloud Vault (Free) and all modules...");
    await db.collection("pos_products").doc(masterProduct.id).set(masterProduct, { merge: true });
    console.log("Master product bcos-master successfully updated in Firestore!");
    process.exit(0);
  } catch (err) {
    console.error("Error updating bcos-master:", err);
    process.exit(1);
  }
}

reseed();
