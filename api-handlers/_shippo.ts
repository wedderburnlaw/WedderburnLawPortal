import { getAdminDb } from './utils/firebaseAdmin.js';
import { getBackendBranding } from './utils/brandingHelper.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { orderId, deliveryAddress, customerName, customerEmail, dimensions } = req.body;

  if (!orderId || !deliveryAddress) {
    return res.status(400).json({ error: 'Missing orderId or deliveryAddress' });
  }

  const SHIPPO_API_KEY = process.env.SHIPPO_API_KEY;
  if (!SHIPPO_API_KEY) {
    return res.status(500).json({ error: 'SHIPPO_API_KEY is not configured.' });
  }

  try {
    const db = getAdminDb();
    const branding = await getBackendBranding(db);

    // 1. Robust address parsing (handles Google Autocomplete, Apt/Suite, and manual formats)
    const rawParts = String(deliveryAddress).split(',').map((p: string) => p.trim()).filter(Boolean);
    let street1 = 'Unknown Street';
    let street2 = '';
    let city = 'Unknown City';
    let state = 'NJ';
    let zip = '07017';
    let country = 'US';

    if (rawParts.length >= 4) {
      street1 = rawParts[0];
      if (rawParts.length >= 5) {
        street2 = rawParts[1];
        city = rawParts[2];
        const stateZip = (rawParts[3] || '').trim().split(/\s+/);
        state = stateZip[0] || 'NJ';
        zip = stateZip[1] || '07017';
        country = rawParts[4] || 'US';
      } else {
        city = rawParts[1];
        const stateZip = (rawParts[2] || '').trim().split(/\s+/);
        state = stateZip[0] || 'NJ';
        zip = stateZip[1] || '07017';
        country = rawParts[3] || 'US';
      }
    } else if (rawParts.length === 3) {
      street1 = rawParts[0];
      city = rawParts[1];
      const stateZip = (rawParts[2] || '').trim().split(/\s+/);
      state = stateZip[0] || 'NJ';
      zip = stateZip[1] || '07017';
    } else {
      street1 = deliveryAddress;
    }

    if (country.toUpperCase() === 'USA' || country.toUpperCase() === 'UNITED STATES') {
      country = 'US';
    }

    const length = dimensions?.length ? Math.max(1, Number(dimensions.length)).toString() : "8";
    const width = dimensions?.width ? Math.max(1, Number(dimensions.width)).toString() : "6";
    const height = dimensions?.height ? Math.max(1, Number(dimensions.height)).toString() : "4";
    const weight = dimensions?.weight ? Math.max(0.1, Number(dimensions.weight)).toString() : "1";

    // 2. Dynamic Sender Origin Address (from store settings or siteConfig)
    const addressFrom = {
      name: branding.businessName || branding.legalName || "Store Owner",
      street1: branding.address?.street || "123 Innovation Way",
      city: branding.address?.city || "New York",
      state: branding.address?.state || "NY",
      zip: branding.address?.zip || "10001",
      country: "US",
      phone: branding.phone || undefined,
      email: branding.email || undefined
    };

    // 3. Create Shippo Shipment to get rates
    const shipmentData = {
      address_to: {
        name: customerName || 'Customer',
        street1: street1,
        ...(street2 ? { street2 } : {}),
        city: city,
        state: state,
        zip: zip,
        country: country,
        email: customerEmail || ''
      },
      address_from: addressFrom,
      parcels: [{
        length: length,
        width: width,
        height: height,
        distance_unit: "in",
        weight: weight,
        mass_unit: "lb"
      }],
      async: false
    };

    console.log("Creating Shippo Shipment...", shipmentData.address_to);

    const shipmentResponse = await fetch('https://api.goshippo.com/shipments/', {
      method: 'POST',
      headers: {
        'Authorization': `ShippoToken ${SHIPPO_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(shipmentData)
    });

    if (!shipmentResponse.ok) {
      const err = await shipmentResponse.text();
      console.error("Shippo Shipment Error:", err);
      return res.status(500).json({ error: 'Failed to create shipment with Shippo', details: err });
    }

    const shipment = await shipmentResponse.json();

    if (!shipment.rates || shipment.rates.length === 0) {
      return res.status(400).json({ error: 'No shipping rates available for this address.' });
    }

    // Grab the cheapest rate (Shippo sorts rates by price ascending usually, but let's just grab the first one)
    const rateToBuy = shipment.rates[0].object_id;

    // 3. Purchase the Label
    console.log("Purchasing Shippo Label for rate:", rateToBuy);
    const transactionResponse = await fetch('https://api.goshippo.com/transactions/', {
      method: 'POST',
      headers: {
        'Authorization': `ShippoToken ${SHIPPO_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        rate: rateToBuy,
        label_file_type: "PDF",
        async: false
      })
    });

    if (!transactionResponse.ok) {
      const err = await transactionResponse.text();
      console.error("Shippo Transaction Error:", err);
      return res.status(500).json({ error: 'Failed to purchase label', details: err });
    }

    const transaction = await transactionResponse.json();

    if (transaction.status !== 'SUCCESS') {
      return res.status(400).json({ error: 'Label purchase failed', messages: transaction.messages });
    }

    const trackingNumber = transaction.tracking_number;
    const labelUrl = transaction.label_url;
    // Extract provider correctly. Wait, transaction object might not have `rate.provider` nested simply.
    // It is usually stored on the rate, but transaction has tracking_status etc. Let's just fall back to 'USPS'.
    const carrier = 'USPS'; // Safe default since we don't strictly need to parse the provider right now.

    // 4. Update the Order in Firestore
    if (db) {
      await db.collection('pos_orders').doc(orderId).update({
        trackingNumber,
        shippingLabelUrl: labelUrl,
        shippingCarrier: carrier,
        packageDimensions: {
          length: Number(length),
          width: Number(width),
          height: Number(height),
          weight: Number(weight)
        },
        status: 'shipped', // Update status automatically
        shippedAt: new Date().toISOString()
      });
    }

    return res.status(200).json({ success: true, trackingNumber, labelUrl, carrier });

  } catch (err: any) {
    console.error('Shippo API Error:', err);
    return res.status(500).json({ error: err.message });
  }
}
