export interface DemoTemplate {
  id: 'retail' | 'sports' | 'services' | 'restaurant';
  title: string;
  subtitle: string;
  badge: string;
  iconName: string;
  description: string;
  replacesApp: string;
  defaultView: string;
  highlights: string[];
  metrics: {
    revenue: string;
    orders: string;
    customers: string;
    growth: string;
  };
  sampleData: {
    products: any[];
    customers: any[];
    orders: any[];
    bookings: any[];
    events: any[];
    forms: any[];
    invoices: any[];
    subscriptions: any[];
    discounts: any[];
    staff: any[];
  };
}

export const DEMO_TEMPLATES: DemoTemplate[] = [
  {
    id: 'retail',
    title: 'Retail & E-Commerce OS',
    subtitle: 'Shopify & Square POS Alternative',
    badge: 'Shopify Alternative',
    iconName: 'ShoppingBag',
    description: 'Complete online storefront, point of sale, inventory tracking, shipping fulfillment, and promo discount engine.',
    replacesApp: 'Replaces Shopify ($39/mo) + POS Pro ($89/mo) + Klaviyo ($45/mo)',
    defaultView: 'inventory',
    highlights: ['Barcode POS Scanner', 'Live Inventory & Stock Alerts', 'Shippo Shipping & Local Pickup', 'Promo Code Engine'],
    metrics: {
      revenue: '$48,920.00',
      orders: '1,248 Orders',
      customers: '890 Buyers',
      growth: '+24.5%'
    },
    sampleData: {
      products: [
        { id: 'p1', name: 'Premium Performance Jersey', price: 65, stock: 42, category: 'Apparel', barcode: '84012938101', sku: 'JERSEY-BLK-M', image: 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?w=600&auto=format&fit=crop' },
        { id: 'p2', name: 'Pro Grip Athletic Socks (3-Pack)', price: 18, stock: 120, category: 'Accessories', barcode: '84012938102', sku: 'SOCK-WHT-L', image: 'https://images.unsplash.com/photo-1586350977771-b3b0abd50c82?w=600&auto=format&fit=crop' },
        { id: 'p3', name: 'Hydration Thermal Water Bottle 32oz', price: 32, stock: 4, category: 'Equipment', barcode: '84012938103', sku: 'BOT-SLV-32', image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600&auto=format&fit=crop' },
        { id: 'p4', name: 'Heavyweight Fleece Training Hoodie', price: 85, stock: 18, category: 'Apparel', barcode: '84012938104', sku: 'HDIE-GRY-L', image: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=600&auto=format&fit=crop' }
      ],
      customers: [
        { id: 'c1', firstName: 'Marcus', lastName: 'Vance', email: 'marcus.v@example.com', phone: '(555) 234-5678', totalSpent: 420, loyaltyPoints: 420, tags: ['VIP', 'Repeat Buyer'], createdAt: '2026-01-12' },
        { id: 'c2', firstName: 'Elena', lastName: 'Rostova', email: 'elena.r@example.com', phone: '(555) 876-5432', totalSpent: 1150, loyaltyPoints: 1150, tags: ['Wholesale', 'VIP'], createdAt: '2025-11-04' }
      ],
      orders: [
        { id: 'ord-1001', customerName: 'Marcus Vance', total: 148.00, status: 'fulfilled', items: 3, createdAt: '2026-07-30' },
        { id: 'ord-1002', customerName: 'Elena Rostova', total: 320.00, status: 'processing', items: 5, createdAt: '2026-07-31' }
      ],
      bookings: [
        { id: 'rb1', name: 'Marcus Vance', service: 'Personal Fitting & Consultation', date: '2026-08-05', time: '14:00', status: 'confirmed' }
      ],
      events: [
        { id: 'rev1', title: 'Summer Collection VIP Warehouse Sale', date: '2026-08-15', location: 'Flagship Showroom', ticketsSold: 94, totalCapacity: 150, price: 0 }
      ],
      forms: [
        { id: 'rf1', title: 'Wholesale Application Form', submissionsCount: 48, status: 'active' }
      ],
      invoices: [
        { id: 'inv-881', clientName: 'Summit Athletic Club', totalAmount: 1850.00, status: 'paid', dueDate: '2026-08-15' }
      ],
      subscriptions: [
        { id: 'sub-1', clientName: 'Elena Rostova', planName: 'Monthly Gear Box', amount: 49.00, interval: 'month', status: 'active' }
      ],
      discounts: [
        { id: 'd1', code: 'SUMMER20', type: 'percent', value: 20, usedCount: 142, status: 'active' }
      ],
      staff: [
        { id: 's1', name: 'Alex Rivera', role: 'Store Manager', status: 'online' }
      ]
    }
  },
  {
    id: 'sports',
    title: 'Sports Club & Academy OS',
    subtitle: 'PlayMetrics & LeagueApps Alternative',
    badge: 'PlayMetrics Alternative',
    iconName: 'Trophy',
    description: 'Centralized club administration, team rosters, recurring monthly dues, QR ticket door scanner, waivers, and parent chat.',
    replacesApp: 'Replaces PlayMetrics ($1,500+/yr) + Eventbrite ($30+/mo) + Formstack ($50/mo)',
    defaultView: 'events',
    highlights: ['Player Roster CRM', 'Recurring Dues Subscriptions', 'QR Code Ticket Door Scanner', 'Digital Liability Waivers'],
    metrics: {
      revenue: '$112,400.00',
      orders: '420 Players',
      customers: '310 Families',
      growth: '+38.2%'
    },
    sampleData: {
      products: [
        { id: 'sp1', name: 'Official Club Home Match Kit 2026', price: 95, stock: 85, category: 'Uniforms', barcode: '99012381', sku: 'KIT-HOME-M', image: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=600&auto=format&fit=crop' },
        { id: 'sp2', name: 'Elite Training Tracksuit Jacket', price: 78, stock: 40, category: 'Apparel', barcode: '99012382', sku: 'TRK-JAX-L', image: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop' },
        { id: 'sp3', name: 'Pro Match Matchday Soccer Ball (Size 5)', price: 45, stock: 60, category: 'Gear', barcode: '99012383', sku: 'BAL-PRO-5', image: 'https://images.unsplash.com/photo-1614632537197-38a17061c2bd?w=600&auto=format&fit=crop' }
      ],
      customers: [
        { id: 'sc1', firstName: 'Jordan', lastName: 'Hayes (Parent of Liam)', email: 'jordan.h@example.com', phone: '(555) 998-1122', totalSpent: 1400, loyaltyPoints: 200, tags: ['U14 Academy', 'Tuition Paid'] },
        { id: 'sc2', firstName: 'Samantha', lastName: 'Miller (Parent of Chloe)', email: 'sam.m@example.com', phone: '(555) 334-9988', totalSpent: 2100, loyaltyPoints: 450, tags: ['U16 Select', 'Captain'] }
      ],
      orders: [
        { id: 'sord-501', customerName: 'Jordan Hayes', total: 190.00, status: 'fulfilled', items: 2, createdAt: '2026-07-28' }
      ],
      bookings: [
        { id: 'b1', name: 'Liam Hayes', service: 'Private 1-on-1 Striker Session', date: '2026-08-05', time: '16:00', status: 'confirmed' },
        { id: 'b2', name: 'Chloe Miller', service: 'Goalkeeper Specialist Training', date: '2026-08-06', time: '17:30', status: 'confirmed' }
      ],
      events: [
        { id: 'ev1', title: '2026 Fall Tryouts & College Showcase', date: '2026-08-12', location: 'Main Turf Field A', ticketsSold: 184, totalCapacity: 250, price: 35 },
        { id: 'ev2', title: 'Annual Club Awards & Gala Banquet', date: '2026-09-20', location: 'Grand Ballroom', ticketsSold: 310, totalCapacity: 400, price: 45 }
      ],
      forms: [
        { id: 'f1', title: 'Player Medical & Liability Waiver 2026', submissionsCount: 298, status: 'active' },
        { id: 'f2', title: 'Financial Aid & Scholarship Application', submissionsCount: 24, status: 'active' }
      ],
      invoices: [
        { id: 'sinv-201', clientName: 'Jordan Hayes', totalAmount: 350.00, status: 'paid', dueDate: '2026-08-01' }
      ],
      subscriptions: [
        { id: 'sub-sp1', clientName: 'Jordan Hayes', planName: 'U14 Academy Monthly Dues', amount: 175.00, interval: 'month', status: 'active' },
        { id: 'sub-sp2', clientName: 'Samantha Miller', planName: 'U16 Select Monthly Dues', amount: 225.00, interval: 'month', status: 'active' }
      ],
      discounts: [
        { id: 'd-sp1', code: 'SIBLING15', type: 'percent', value: 15, usedCount: 38, status: 'active' }
      ],
      staff: [
        { id: 's2', name: 'Coach David Vance', role: 'Head Director', status: 'online' }
      ]
    }
  },
  {
    id: 'services',
    title: 'Service & Appointment OS',
    subtitle: 'Calendly & Square Appointments Alternative',
    badge: 'Calendly Alternative',
    iconName: 'Calendar',
    description: 'Automated appointment calendar booking, intake forms, deposit collection, digital invoices, and client loyalty.',
    replacesApp: 'Replaces Calendly ($16/mo) + HoneyBook ($39/mo) + Mindbody ($139/mo)',
    defaultView: 'booking',
    highlights: ['Automated Calendar Booking', 'Client Intake Forms', 'Digital Quotes & Invoices', 'Client Loyalty Points'],
    metrics: {
      revenue: '$34,600.00',
      orders: '280 Sessions',
      customers: '195 Clients',
      growth: '+18.9%'
    },
    sampleData: {
      products: [
        { id: 'svp1', name: 'Organic Herbal Aftercare Serum 50ml', price: 42, stock: 35, category: 'Skincare', barcode: '770192', sku: 'SER-50ML', image: 'https://images.unsplash.com/photo-1608248597260-657d697b712b?w=600&auto=format&fit=crop' },
        { id: 'svp2', name: 'Hydrating Botanical Facial Mist', price: 28, stock: 50, category: 'Skincare', barcode: '770193', sku: 'MST-250', image: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&auto=format&fit=crop' }
      ],
      customers: [
        { id: 'svc1', firstName: 'David', lastName: 'Kim', email: 'david.k@example.com', phone: '(555) 443-1209', totalSpent: 890, tags: ['VIP Client', 'Bi-Weekly'] },
        { id: 'svc2', firstName: 'Rachel', lastName: 'Green', email: 'rachel.g@example.com', phone: '(555) 990-2134', totalSpent: 1450, tags: ['Executive Retainer', 'VIP'] }
      ],
      orders: [
        { id: 'svord-1', customerName: 'David Kim', total: 120.00, status: 'fulfilled', items: 2, createdAt: '2026-07-29' }
      ],
      bookings: [
        { id: 'sb1', name: 'David Kim', service: 'Full Strategy & Architecture Consultation', date: '2026-08-04', time: '10:00', status: 'confirmed' },
        { id: 'sb2', name: 'Rachel Green', service: 'Executive Coaching Session', date: '2026-08-04', time: '14:00', status: 'confirmed' }
      ],
      events: [
        { id: 'svev1', title: 'Masterclass: Business Scaling & Automation', date: '2026-08-22', location: 'Online Webinar Studio', ticketsSold: 112, totalCapacity: 200, price: 49 }
      ],
      forms: [
        { id: 'sf1', title: 'New Client Intake & Project Brief', submissionsCount: 142, status: 'active' }
      ],
      invoices: [
        { id: 'sinv1', clientName: 'David Kim', totalAmount: 1200.00, status: 'pending', dueDate: '2026-08-10' }
      ],
      subscriptions: [
        { id: 'sub-svc1', clientName: 'David Kim', planName: 'Monthly Retainer Membership', amount: 450.00, interval: 'month', status: 'active' }
      ],
      discounts: [
        { id: 'sd1', code: 'NEWCLIENT25', type: 'percent', value: 25, usedCount: 64, status: 'active' }
      ],
      staff: [
        { id: 's3', name: 'Sarah Connor', role: 'Lead Consultant', status: 'online' }
      ]
    }
  },
  {
    id: 'restaurant',
    title: 'Restaurant & Local Delivery OS',
    subtitle: 'Toast & DoorDash Alternative',
    badge: 'Toast Alternative',
    iconName: 'Utensils',
    description: 'Menu ordering, local driver dispatch app, kitchen POS, SMS blast notifications, and customer loyalty rewards.',
    replacesApp: 'Replaces Toast ($69/mo) + DoorDash Drive Commissions (30%) + Homebase ($20/mo)',
    defaultView: 'pos',
    highlights: ['Kitchen POS Register', 'Local Driver Dispatch App', 'SMS Promotional Blasts', 'Employee Time Clock & Payroll'],
    metrics: {
      revenue: '$62,100.00',
      orders: '3,410 Orders',
      customers: '1,840 Regulars',
      growth: '+31.4%'
    },
    sampleData: {
      products: [
        { id: 'rp1', name: 'Artisanal Wood-Fired Margherita Pizza', price: 22, stock: 99, category: 'Entrees', barcode: '1001', sku: 'PIZ-MARG', image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop' },
        { id: 'rp2', name: 'Truffle Parmesan Garlic Fries', price: 12, stock: 99, category: 'Sides', barcode: '1002', sku: 'SIDE-TRUF', image: 'https://images.unsplash.com/photo-1576107232684-1279f3908594?w=600&auto=format&fit=crop' },
        { id: 'rp3', name: 'Signature Double Smash Burger & Cheese', price: 18, stock: 99, category: 'Entrees', barcode: '1003', sku: 'BRG-SMASH', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop' }
      ],
      customers: [
        { id: 'rc1', firstName: 'Tony', lastName: 'Stark', email: 'tony@example.com', phone: '(555) 777-9900', totalSpent: 640, loyaltyPoints: 640, tags: ['Regular', 'Delivery VIP'] },
        { id: 'rc2', firstName: 'Bruce', lastName: 'Banner', email: 'bruce.b@example.com', phone: '(555) 888-2233', totalSpent: 410, loyaltyPoints: 410, tags: ['Takeout'] }
      ],
      orders: [
        { id: 'rord1', customerName: 'Tony Stark', total: 54.00, status: 'out_for_delivery', items: 2, createdAt: '2026-08-01' },
        { id: 'rord2', customerName: 'Bruce Banner', total: 34.00, status: 'fulfilled', items: 1, createdAt: '2026-08-01' }
      ],
      bookings: [
        { id: 'resb1', name: 'Tony Stark', service: 'VIP Chef Table Reservation (Party of 4)', date: '2026-08-06', time: '19:30', status: 'confirmed' }
      ],
      events: [
        { id: 'resev1', title: 'Wine Tasting & Chef Pairing Dinner', date: '2026-08-25', location: 'Patio Dining Room', ticketsSold: 42, totalCapacity: 50, price: 85 }
      ],
      forms: [
        { id: 'resf1', title: 'Private Event Catering Request', submissionsCount: 65, status: 'active' }
      ],
      invoices: [
        { id: 'resinv1', clientName: 'Stark Industries Corporate Lunch', totalAmount: 890.00, status: 'paid', dueDate: '2026-08-02' }
      ],
      subscriptions: [
        { id: 'ressub1', clientName: 'Tony Stark', planName: 'VIP Dining Pass (15% Off All Orders)', amount: 29.00, interval: 'month', status: 'active' }
      ],
      discounts: [
        { id: 'resd1', code: 'PIZZANIGHT', type: 'percent', value: 15, usedCount: 310, status: 'active' }
      ],
      staff: [
        { id: 's4', name: 'Chef Mario Rossi', role: 'Head Chef', status: 'online' }
      ]
    }
  }
];
