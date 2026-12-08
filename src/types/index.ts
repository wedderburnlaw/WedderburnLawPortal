export interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
  color?: string;
  stock: number;
  sku?: string;
  imageUrl?: string;
  images?: string[]; // Multiple image URLs for product gallery / slideshow
  autoCycleImages?: boolean; // Enable automatic cycling/slideshow of product images
  cycleInterval?: number; // Slideshow cycle speed in seconds (default: 3s)
  unlimitedStock?: boolean; // Infinite / unlimited stock toggle (never marks item out-of-stock or auto-removes)
  allowOversell?: boolean;
  deliveryAvailable?: boolean;
  stripePaymentLink?: string;
  redirectUrl?: string;
  subscriptionText?: string;
  interval?: 'month' | 'year';
  shippingAvailable?: boolean;
  shippoLength?: number;
  shippoWidth?: number;
  shippoHeight?: number;
  shippoWeight?: number;
  isRecurring?: boolean;
  recurringInterval?: 'day' | 'week' | 'month' | 'year';
  subscriptionPaymentLink?: string;
  modules?: ProductConfigurationOption[];
  allowQuote?: boolean;
  quoteOnly?: boolean;
  showPriceOnQuote?: boolean;
  hideAddonsOnQuote?: boolean;
  description?: string;
  storeIds?: string[]; // IDs/slugs of store pages where this product is displayed. Default: ['default']
  loyaltyEligible?: boolean; // Defaults to true; false excludes from points accrual
  loyaltyPoints?: number; // Optional custom bonus points per unit
  pointsPrice?: number; // Optional points required to purchase/redeem item with loyalty points
  allowPointsRedemption?: boolean; // Whether customers can redeem loyalty points for this item
  discountEligibility?: 'all' | 'specific' | 'none'; // 'all' (default), 'specific' (only allowedDiscountCodes), 'none' (excluded from discounts)
  allowedDiscountCodes?: string[]; // Specific promo codes permitted when discountEligibility is 'specific'
}

export interface ConfigurationChoice {
  id: string;
  label: string; // e.g. "Jet Black", "Heather Grey", "XL", "Fitted"
  priceAdjustment?: number; // delta in dollars, e.g. 0, 2.00, 5.00
  colorCode?: string; // hex code for color swatches, e.g. "#000000", "#ffffff", "#1e3a8a"
  imageUrl?: string; // photo associated with this color/variant to auto-switch photo
  imageIndex?: number; // slide index in images array to switch photo
}

export interface ProductConfigurationOption {
  id: string;
  name: string; // e.g. "Color", "Size", "Style", "Add-On"
  type?: 'color' | 'size' | 'select' | 'checkbox'; // 'color' renders color swatches, 'size' renders size pills!
  choices?: ConfigurationChoice[];
  required?: boolean;
  price?: number; // legacy backwards compat for simple add-ons
  description?: string;
  category?: string;
  subscriptionText?: string;
  hideOnQuote?: boolean;
}

export interface StorePageConfig {
  id: string;
  name: string;
  slug: string; // e.g. "vip", "wholesale", "private"
  visibility: 'public' | 'hidden'; // 'hidden' = unlisted direct-link only
  headline?: string; // Custom banner title
  description?: string; // Custom subtitle or note
  createdAt?: any;
  updatedAt?: any;
}

export interface ProductCategory {
  id: string;
  name: string;
  description?: string;
  order?: number; // Sorting index for category display order
  isVisible?: boolean; // Whether category is visible in Store / POS
  createdAt?: any;
}

export interface CartItem extends Product {
  quantity: number;
  cartLineId?: string;
  selectedModules?: any[];
  selectedVariantsSummary?: string; // e.g. "Color: Crimson Red • Size: XL"
  selectedConfigurations?: Record<string, string>; // e.g. { Color: "Crimson Red", Size: "XL" }
  chosenChoices?: ConfigurationChoice[];
  unitPrice?: number;
  basePrice?: number;
}

export interface Customer {
  id: string;
  name?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  businessName?: string;
  activeChatSessionId?: string;
  lastChatAt?: any;
  request?: string;
  customRequest?: string;
  inquiry?: string;
  message?: string;
  projectScope?: string;
  services?: string[] | string;
  notes?: string;
  tags?: string[];
  totalSpent?: number;
  loyaltyPoints?: number;
  lastPurchaseDate?: any;
  createdAt?: any;
  connectedAt?: any; // When the user first connected as a lead or signed up
  accountCreatedAt?: any; // When auth account was created
  authUid?: string;
  leadType?: string;
  source?: string;
  isLead?: boolean;
  company?: string;
  title?: string; // Job title / Position (e.g. CEO, Founder, Managing Member)
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  lifecycleStatus?: 'active' | 'lead' | 'past' | 'future';
  isGuest?: boolean;
  domain?: string;
  repo?: string;
  bcosStatus?: 'not_enrolled' | 'active' | 'past_due' | 'cancelled' | 'pending';
  bcosPlan?: string;
  lastEngineUpdate?: any;
  lastUpdateStatus?: 'success' | 'failed' | string;
  lastUpdateCommit?: string;
  lastUpdateError?: string | null;
  lastUpdateLog?: string;
  lastFollowUp?: {
    id?: string;
    type?: string;
    sentVia: 'sms' | 'email' | 'both';
    sentAt: string | number;
    title: string;
    services?: string[];
    note?: string;
  };
  followUpHistory?: Array<{
    id?: string;
    type?: string;
    sentVia: 'sms' | 'email' | 'both';
    sentAt: string | number;
    title: string;
    services?: string[];
    note?: string;
  }>;
}

export interface Order {
  id: string;
  type?: string;
  eventId?: string;
  eventTitle?: string;
  customerId?: string;
  customerEmail?: string;
  quantity?: number;
  items?: any[];
  total: number;
  status?: string;
  timestamp?: any;
  paidAt?: any;
  stripePaymentId?: string;
  fulfillmentMethod?: string;
  deliveryAddress?: string;
  trackingNumber?: string;
  shippingLabelUrl?: string;
  shippingCarrier?: string;
  loyaltyPointsAwarded?: boolean;
  loyaltyPointsEarned?: number;
  paymentMethod?: string;
}

export interface SocialPost {
  id: string;
  content: string;
  mediaUrl?: string;
  platforms: ('facebook' | 'instagram' | 'twitter' | 'youtube')[];
  status: 'published' | 'scheduled';
  scheduledTime?: string;
  createdAt: any;
  stats?: {
    likes: number;
    comments: number;
    shares: number;
    views?: number;
  };
}
