import React, { useState, useEffect, useRef } from 'react';
import { Plus, Minus, Trash2, Edit2, Search, X, Package, AlertCircle, ScanLine, Image as ImageIcon, Link as LinkIcon, Upload, Tag, FolderPlus, Check, Store, Globe, Eye, EyeOff, Copy, ExternalLink, Star, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Layers, Palette, Shirt, Boxes, DollarSign, TrendingUp, Sparkles, AlertTriangle, Filter } from 'lucide-react';
import { collection, query, where, getDocs, updateDoc, doc, setDoc, deleteDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, auth, storage } from '../../utils/firebase';
import { BarcodeScanner } from '../../components/BarcodeScanner';
import { useScannerGun } from '../../hooks/useScannerGun';
import { useInventory } from '../../hooks/useInventory';
import { inventoryService } from '../../services/inventoryService';
import { Product, ProductCategory, StorePageConfig } from '../../types';
import { useLocationContext } from '../../contexts/LocationContext';
import { InventoryMetricsView } from '../../views/dashboard/InventoryMetricsView';


const formatImageUrl = (url?: string) => {
  if (!url) return '';
  if (url.includes('drive.google.com/uc')) {
    return url.replace('uc?export=view&id=', 'thumbnail?sz=w1000&id=');
  }
  if (url.includes('/file/d/')) {
    const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      return `https://drive.google.com/thumbnail?sz=w1000&id=${match[1]}`;
    }
  }
  return url;
};
// Utility to convert Google Drive share links to direct image links
const formatGoogleDriveLink = (url: string) => {
  if (!url) return '';
  const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return `https://drive.google.com/thumbnail?sz=w1000&id=${match[1]}`;
  }
  return url;
};

export function InventoryModule() {
  const { products, loading } = useInventory();
  const { activeLocationId } = useLocationContext();
  const [searchQuery, setSearchQuery] = useState('');
  const [metricFilter, setMetricFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'infinite'>('all');
  
  // Modals
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerTarget, setScannerTarget] = useState<'search' | 'sku'>('search');
  
  // Form State
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('General');
  const [description, setDescription] = useState('');
  const [stock, setStock] = useState('0');
  const [sku, setSku] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [unlimitedStock, setUnlimitedStock] = useState(false);
  const [allowOversell, setAllowOversell] = useState(false);
  const [deliveryAvailable, setDeliveryAvailable] = useState(false);
  const [shippingAvailable, setShippingAvailable] = useState(false);
  const [shippoLength, setShippoLength] = useState('');
  const [shippoWidth, setShippoWidth] = useState('');
  const [shippoHeight, setShippoHeight] = useState('');
  const [shippoWeight, setShippoWeight] = useState('');
  const [stripePaymentLink, setStripePaymentLink] = useState('');
  const [subscriptionPaymentLink, setSubscriptionPaymentLink] = useState('');
  const [subscriptionText, setSubscriptionText] = useState('');
  const [redirectUrl, setRedirectUrl] = useState('');
  const [modules, setModules] = useState<any[]>([]);
  const [allowQuote, setAllowQuote] = useState(false);
  const [quoteOnly, setQuoteOnly] = useState(false);
  const [showPriceOnQuote, setShowPriceOnQuote] = useState(false);
  const [hideAddonsOnQuote, setHideAddonsOnQuote] = useState(false);
  const [storeIds, setStoreIds] = useState<string[]>(['default']);
  const [loyaltyEligible, setLoyaltyEligible] = useState<boolean>(true);
  const [loyaltyPoints, setLoyaltyPoints] = useState<string>('');
  const [pointsPrice, setPointsPrice] = useState<string>('');
  const [discountEligibility, setDiscountEligibility] = useState<'all' | 'specific' | 'none'>('all');
  const [allowedDiscountCodes, setAllowedDiscountCodes] = useState<string[]>([]);
  const [availableDiscountCodes, setAvailableDiscountCodes] = useState<string[]>([]);
  const [manualDiscountCodeInput, setManualDiscountCodeInput] = useState<string>('');

  // Multi-Storefront / Store Pages Management State
  const [storePages, setStorePages] = useState<StorePageConfig[]>([]);
  const [isStorePagesModalOpen, setIsStorePagesModalOpen] = useState(false);
  const [editingStorePage, setEditingStorePage] = useState<StorePageConfig | null>(null);
  const [storePageName, setStorePageName] = useState('');
  const [storePageSlug, setStorePageSlug] = useState('');
  const [storePageVisibility, setStorePageVisibility] = useState<'public' | 'hidden'>('hidden');
  const [storePageHeadline, setStorePageHeadline] = useState('');
  const [storePageDescription, setStorePageDescription] = useState('');
  const [isSavingStorePage, setIsSavingStorePage] = useState(false);
  const [copiedStoreLinkId, setCopiedStoreLinkId] = useState<string | null>(null);

  // Category Management State
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');
  const [isSavingCategory, setIsSavingCategory] = useState(false);

  // Image Upload State
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [newImageUrlInput, setNewImageUrlInput] = useState('');
  const [previewImageIndex, setPreviewImageIndex] = useState(0);
  const [autoCycleImages, setAutoCycleImages] = useState<boolean>(true);
  const [cycleInterval, setCycleInterval] = useState<number>(3);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubCats = inventoryService.listenToCategories((cats) => {
      setCategories(cats);
    });

    const unsubPages = onSnapshot(collection(db, 'store_pages'), (snapshot) => {
      const pages: StorePageConfig[] = [];
      snapshot.forEach(docSnap => {
        pages.push({ id: docSnap.id, ...docSnap.data() } as StorePageConfig);
      });
      setStorePages(pages);
    }, (err) => {
      console.warn("Could not load store pages:", err.message);
    });

    const unsubDiscounts = onSnapshot(collection(db, 'discounts'), (snapshot) => {
      const codes: string[] = [];
      snapshot.forEach(docSnap => {
        const d = docSnap.data();
        if (d.code && (d.status === 'active' || !d.status)) {
          codes.push(d.code.toUpperCase());
        }
      });
      setAvailableDiscountCodes(Array.from(new Set(codes)));
    }, (err) => {
      console.warn("Could not load discount codes:", err.message);
    });

    return () => {
      unsubCats();
      unsubPages();
      unsubDiscounts();
    };
  }, []);

  // Canvas Image Compression Fallback
  const compressImageToBase64 = (file: File, maxWidth = 1200, quality = 0.82): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(event.target?.result as string);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = (err) => reject(err);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploadingImage(true);
    const uploadedUrls: string[] = [];
    try {
      for (const file of Array.from(files) as File[]) {
        try {
          const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
          const storageRef = ref(storage, `products/${Date.now()}_${cleanName}`);
          const snapshot = await uploadBytes(storageRef, file);
          const downloadUrl = await getDownloadURL(snapshot.ref);
          uploadedUrls.push(downloadUrl);
        } catch (storageErr) {
          console.warn("Storage upload failed or unavailable, falling back to compressed base64:", storageErr);
          const compressedDataUrl = await compressImageToBase64(file);
          uploadedUrls.push(compressedDataUrl);
        }
      }
      if (uploadedUrls.length > 0) {
        setImages(prev => {
          const combined = [...prev, ...uploadedUrls];
          if (!imageUrl) {
            setImageUrl(combined[0] || '');
          }
          return combined;
        });
      }
    } catch (err) {
      console.error("Failed to process image:", err);
      alert("Could not process image file. Please try another image.");
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddImageUrl = () => {
    const raw = newImageUrlInput.trim();
    if (!raw) return;
    const splitUrls = raw.split(/[\n,]+/).map(u => u.trim()).filter(Boolean);
    const formattedUrls: string[] = [];
    splitUrls.forEach(url => {
      const formatted = formatGoogleDriveLink(url);
      if (formatted && !images.includes(formatted) && !formattedUrls.includes(formatted)) {
        formattedUrls.push(formatted);
      }
    });

    if (formattedUrls.length > 0) {
      setImages(prev => {
        const next = [...prev, ...formattedUrls];
        if (!imageUrl) setImageUrl(next[0] || '');
        return next;
      });
    }
    setNewImageUrlInput('');
  };

  const handleRemoveImage = (indexToRemove: number) => {
    setImages(prev => {
      const next = prev.filter((_, idx) => idx !== indexToRemove);
      setImageUrl(next[0] || '');
      return next;
    });
    setPreviewImageIndex(prev => Math.max(0, Math.min(prev, images.length - 2)));
  };

  const handleSetPrimaryImage = (index: number) => {
    if (index === 0) return;
    setImages(prev => {
      const target = prev[index];
      const remaining = prev.filter((_, idx) => idx !== index);
      const next = [target, ...remaining];
      setImageUrl(next[0] || '');
      return next;
    });
    setPreviewImageIndex(0);
  };

  const handleMoveImage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= images.length) return;
    setImages(prev => {
      const updated = [...prev];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      setImageUrl(updated[0] || '');
      return updated;
    });
    setPreviewImageIndex(toIndex);
  };

  // Category CRUD Handlers
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    if (categories.some(c => c.name.toLowerCase() === trimmed.toLowerCase())) {
      alert("A category with this name already exists.");
      return;
    }
    setIsSavingCategory(true);
    try {
      await inventoryService.addCategory({ name: trimmed });
      setNewCategoryName('');
      setCategory(trimmed);
    } catch (err) {
      console.error("Failed to add category", err);
      alert("Failed to create category.");
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleUpdateCategory = async (id: string, oldName: string) => {
    const trimmed = editingCategoryName.trim();
    if (!trimmed || trimmed === oldName) {
      setEditingCategoryId(null);
      return;
    }
    setIsSavingCategory(true);
    try {
      await inventoryService.updateCategory(id, { name: trimmed });
      // Update any products using the old category name
      const prodsToUpdate = products.filter(p => p.category === oldName);
      for (const prod of prodsToUpdate) {
        await inventoryService.updateProduct(prod.id, { category: trimmed });
      }
      if (category === oldName) {
        setCategory(trimmed);
      }
      setEditingCategoryId(null);
    } catch (err) {
      console.error("Failed to update category", err);
      alert("Failed to rename category.");
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (cat: ProductCategory) => {
    const count = products.filter(p => p.category === cat.name).length;
    const msg = count > 0 
      ? `There are ${count} product(s) in "${cat.name}". Deleting this category will reassign those products to "General". Are you sure?`
      : `Are you sure you want to delete category "${cat.name}"?`;
    if (!window.confirm(msg)) return;

    try {
      await inventoryService.deleteCategory(cat.id);
      if (count > 0) {
        const prodsToUpdate = products.filter(p => p.category === cat.name);
        for (const prod of prodsToUpdate) {
          await inventoryService.updateProduct(prod.id, { category: 'General' });
        }
      }
      if (category === cat.name) {
        setCategory('General');
      }
    } catch (err) {
      console.error("Failed to delete category", err);
      alert("Failed to delete category.");
    }
  };

  const handleMoveCategory = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= categories.length) return;

    const newCategories = [...categories];
    const temp = newCategories[index];
    newCategories[index] = newCategories[targetIndex];
    newCategories[targetIndex] = temp;

    const reordered = newCategories.map((cat, idx) => ({ id: cat.id, order: idx + 1 }));
    setCategories(newCategories.map((c, idx) => ({ ...c, order: idx + 1 })));
    try {
      await inventoryService.reorderCategories(reordered);
    } catch (err) {
      console.error("Failed to reorder categories", err);
    }
  };

  const handleToggleCategoryVisibility = async (cat: ProductCategory) => {
    const nextVis = cat.isVisible === false ? true : false;
    setCategories(prev => prev.map(c => c.id === cat.id ? { ...c, isVisible: nextVis } : c));
    try {
      await inventoryService.updateCategory(cat.id, { isVisible: nextVis });
    } catch (err) {
      console.error("Failed to toggle category visibility", err);
    }
  };

  // Derive unique categories for select dropdown
  const categoryOptions = Array.from(
    new Set([
      'General',
      ...categories.map(c => c.name),
      ...products.map(p => p.category).filter(Boolean)
    ])
  );

  const openNewProductModal = () => {
    setEditingProduct(null);
    setName('');
    setPrice('');
    setCategory('General');
    setDescription('');
    setStock('0');
    setSku('');
    setImageUrl('');
    setImages([]);
    setNewImageUrlInput('');
    setPreviewImageIndex(0);
    setUnlimitedStock(false);
    setAllowOversell(false);
    setDeliveryAvailable(false);
    setShippingAvailable(false);
    setAllowQuote(false);
    setQuoteOnly(false);
    setShowPriceOnQuote(false);
    setHideAddonsOnQuote(false);
    setShippoLength('');
    setShippoWidth('');
    setShippoHeight('');
    setShippoWeight('');
    setStripePaymentLink('');
    setSubscriptionPaymentLink('');
    setSubscriptionText('');
    setRedirectUrl('');
    setModules([]);
    setStoreIds(['default']);
    setLoyaltyEligible(true);
    setLoyaltyPoints('');
    setPointsPrice('');
    setDiscountEligibility('all');
    setAllowedDiscountCodes([]);
    setManualDiscountCodeInput('');
    setAutoCycleImages(true);
    setCycleInterval(3);
    setIsProductModalOpen(true);
  };

  useScannerGun((barcode) => {
    // If the modal is open, we assume the scan is for the SKU field
    if (isProductModalOpen) {
      setSku(barcode);
    } else {
      // Otherwise, it's a global search
      setSearchQuery(barcode);
    }
  });

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setName(product.name);
    setPrice(product.price.toString());
    setCategory(product.category || 'General');
    setDescription(product.description || '');
    setStock(product.unlimitedStock ? '0' : (product.stock ?? 0).toString());
    setSku(product.sku || '');
    const initialImages = Array.isArray(product.images) && product.images.length > 0 
      ? product.images 
      : (product.imageUrl ? [product.imageUrl] : []);
    setImageUrl(product.imageUrl || (initialImages[0] || ''));
    setImages(initialImages);
    setNewImageUrlInput('');
    setPreviewImageIndex(0);
    setAutoCycleImages(product.autoCycleImages !== false);
    setCycleInterval(product.cycleInterval || 3);
    setUnlimitedStock(product.unlimitedStock || false);
    setAllowOversell(product.unlimitedStock || product.allowOversell || false);
    setDeliveryAvailable(product.deliveryAvailable || false);
    setShippingAvailable(product.shippingAvailable || false);
    setAllowQuote(product.allowQuote || false);
    setQuoteOnly(product.quoteOnly || false);
    setShowPriceOnQuote(product.showPriceOnQuote || false);
    setHideAddonsOnQuote(product.hideAddonsOnQuote || false);
    setStoreIds(product.storeIds && product.storeIds.length > 0 ? product.storeIds : ['default']);
    setLoyaltyEligible(product.loyaltyEligible !== false);
    setLoyaltyPoints(typeof product.loyaltyPoints === 'number' && product.loyaltyPoints > 0 ? String(product.loyaltyPoints) : '');
    setPointsPrice(typeof product.pointsPrice === 'number' && product.pointsPrice > 0 ? String(product.pointsPrice) : '');
    setDiscountEligibility(product.discountEligibility || 'all');
    setAllowedDiscountCodes(Array.isArray(product.allowedDiscountCodes) ? product.allowedDiscountCodes : []);
    setManualDiscountCodeInput('');
    setShippoLength(product.shippoLength ? product.shippoLength.toString() : '');
    setShippoWidth(product.shippoWidth ? product.shippoWidth.toString() : '');
    setShippoHeight(product.shippoHeight ? product.shippoHeight.toString() : '');
    setShippoWeight(product.shippoWeight ? product.shippoWeight.toString() : '');
    setStripePaymentLink(product.stripePaymentLink || '');
    setSubscriptionPaymentLink(product.subscriptionPaymentLink || '');
    setSubscriptionText(product.subscriptionText || '');
    setRedirectUrl(product.redirectUrl || '');
    setModules(product.modules || []);
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !price) return;
    
    try {
      const parsedPrice = parseFloat(price);
      if (isNaN(parsedPrice)) {
        alert("Please enter a valid price.");
        return;
      }

      // Normalize all images
      const formattedImages: string[] = [];
      images.forEach(img => {
        const trimmed = (img || '').trim();
        if (trimmed) {
          const formatted = formatGoogleDriveLink(trimmed);
          if (formatted && !formattedImages.includes(formatted)) {
            formattedImages.push(formatted);
          }
        }
      });

      // If user typed a URL in newImageUrlInput without clicking "+"
      if (newImageUrlInput.trim()) {
        const formatted = formatGoogleDriveLink(newImageUrlInput.trim());
        if (formatted && !formattedImages.includes(formatted)) {
          formattedImages.push(formatted);
        }
      }

      const primaryImageUrl = formattedImages[0] || (imageUrl.trim() ? formatGoogleDriveLink(imageUrl.trim()) : '');
      if (primaryImageUrl && !formattedImages.includes(primaryImageUrl)) {
        formattedImages.unshift(primaryImageUrl);
      }

      if (stripePaymentLink.trim() && !stripePaymentLink.trim().startsWith('http')) {
        alert("Please enter a valid URL for the Stripe Payment Link, starting with http:// or https://");
        return;
      }

      const parsedLoyaltyPts = loyaltyPoints.trim() ? parseInt(loyaltyPoints.trim(), 10) : undefined;
      const parsedPointsPrice = pointsPrice.trim() ? parseInt(pointsPrice.trim(), 10) : undefined;

      const productData = {
        name: name.trim(),
        price: parsedPrice,
        category,
        description: description.trim(),
        color: (editingProduct && editingProduct.color) ? editingProduct.color : ['bg-red-500', 'bg-blue-500', 'bg-emerald-500', 'bg-purple-500', 'bg-amber-500'][Math.floor(Math.random() * 5)],
        stock: unlimitedStock ? 0 : (parseInt(stock) || 0),
        unlimitedStock,
        sku: sku.trim(),
        imageUrl: primaryImageUrl,
        images: formattedImages,
        autoCycleImages,
        cycleInterval: cycleInterval || 3,
        allowOversell: unlimitedStock || allowOversell,
        deliveryAvailable,
        shippingAvailable,
        allowQuote,
        quoteOnly: allowQuote ? quoteOnly : false,
        showPriceOnQuote: allowQuote ? showPriceOnQuote : false,
        hideAddonsOnQuote: allowQuote ? hideAddonsOnQuote : false,
        shippoLength: shippingAvailable ? parseFloat(shippoLength) || 0 : 0,
        shippoWidth: shippingAvailable ? parseFloat(shippoWidth) || 0 : 0,
        shippoHeight: shippingAvailable ? parseFloat(shippoHeight) || 0 : 0,
        shippoWeight: shippingAvailable ? parseFloat(shippoWeight) || 0 : 0,
        stripePaymentLink: stripePaymentLink.trim(),
        subscriptionPaymentLink: subscriptionPaymentLink.trim(),
        subscriptionText: subscriptionText.trim(),
        redirectUrl: redirectUrl.trim(),
        modules: modules,
        storeIds: storeIds.length > 0 ? storeIds : ['default'],
        loyaltyEligible,
        loyaltyPoints: parsedLoyaltyPts !== undefined && !isNaN(parsedLoyaltyPts) && parsedLoyaltyPts > 0 ? parsedLoyaltyPts : 0,
        pointsPrice: parsedPointsPrice !== undefined && !isNaN(parsedPointsPrice) && parsedPointsPrice > 0 ? parsedPointsPrice : 0,
        allowPointsRedemption: parsedPointsPrice !== undefined && !isNaN(parsedPointsPrice) && parsedPointsPrice > 0,
        discountEligibility,
        allowedDiscountCodes: discountEligibility === 'specific' ? allowedDiscountCodes : []
      };

      if (editingProduct) {
        await inventoryService.updateProduct(editingProduct.id, productData);
      } else {
        await inventoryService.addProduct({
          ...productData,
          createdAt: new Date().toISOString()
        }, activeLocationId || 'default');
      }
      setIsProductModalOpen(false);
    } catch (err) {
      console.error("Error saving product:", err);
      alert("Failed to save product.");
    }
  };

  const handleSaveStorePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storePageName.trim()) return;

    let slugToUse = storePageSlug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (!slugToUse) {
      slugToUse = storePageName.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    }

    setIsSavingStorePage(true);
    const pageId = editingStorePage?.id || `store_${Date.now()}`;
    const payload = {
      name: storePageName.trim(),
      slug: slugToUse,
      visibility: storePageVisibility,
      headline: storePageHeadline.trim(),
      description: storePageDescription.trim()
    };

    try {
      try {
        await setDoc(doc(db, 'store_pages', pageId), {
          ...payload,
          updatedAt: serverTimestamp(),
          ...(editingStorePage ? {} : { createdAt: serverTimestamp() })
        }, { merge: true });
      } catch (clientErr: any) {
        console.warn('Client Firestore write encountered error, falling back to Admin SDK relay:', clientErr);
        const res = await fetch('/api/store-pages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save', pageId, data: payload })
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || clientErr.message || 'Failed to save store page');
        }
      }

      setStorePageName('');
      setStorePageSlug('');
      setStorePageHeadline('');
      setStorePageDescription('');
      setStorePageVisibility('hidden');
      setEditingStorePage(null);
    } catch (err: any) {
      console.error('Error saving store page:', err);
      alert('Failed to save store page: ' + (err.message || 'Unknown error'));
    } finally {
      setIsSavingStorePage(false);
    }
  };

  const handleDeleteStorePage = async (page: StorePageConfig) => {
    if (window.confirm(`Are you sure you want to delete the store page "${page.name}" (/store/${page.slug})? Products assigned only to this store will no longer be visible here.`)) {
      try {
        try {
          await deleteDoc(doc(db, 'store_pages', page.id));
        } catch (clientErr: any) {
          console.warn('Client Firestore delete encountered error, falling back to Admin SDK relay:', clientErr);
          const res = await fetch('/api/store-pages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'delete', pageId: page.id })
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || clientErr.message || 'Failed to delete store page');
          }
        }
      } catch (err: any) {
        console.error('Error deleting store page:', err);
        alert('Failed to delete store page: ' + (err.message || 'Unknown error'));
      }
    }
  };

  const handleCopyStoreLink = (page: StorePageConfig) => {
    const fullUrl = `${window.location.origin}/store/${page.slug}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedStoreLinkId(page.id);
    setTimeout(() => setCopiedStoreLinkId(null), 2500);
  };

  const handleDeleteProduct = async (id: string, name: string) => {
    if (window.confirm("Are you sure you want to permanently delete this item from inventory?")) {
      try {
        // Check for sold items to refund
        const ordersRef = collection(db, 'pos_orders');
        const q = query(ordersRef, where('status', '==', 'paid'));
        const orderDocs = await getDocs(q);
        
        let relatedOrders = [];
        for (const orderDoc of orderDocs.docs) {
          const data = orderDoc.data();
          if (data.items && data.items.some((item: any) => item.id === id)) {
            relatedOrders.push({ id: orderDoc.id, ...data });
          }
        }

        if (relatedOrders.length > 0) {
          const shouldRefund = window.confirm(`This product was purchased in ${relatedOrders.length} paid order(s). Do you want to automatically refund all buyers via Stripe?`);
          if (shouldRefund) {
            for (const order of relatedOrders) {
              if (order.stripePaymentId) {
                try {
                  const token = await auth.currentUser?.getIdToken();
                  await fetch('/api/refund-payment', {
                    method: 'POST',
                    headers: { 
                      'Content-Type': 'application/json',
                      'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({ paymentIntentId: order.stripePaymentId })
                  });
                  await updateDoc(doc(db, 'pos_orders', order.id), { status: 'refunded' });
                } catch (e) {
                  console.error("Failed to refund order", order.id, e);
                }
              }
            }
            alert(`Successfully refunded ${relatedOrders.length} orders.`);
          }
        }

        await inventoryService.deleteProduct(id);
      } catch (err) {
        console.error("Error deleting product", err);
      }
    }
  };

  const adjustStock = async (id: string, amount: number) => {
    try {
      await inventoryService.adjustStock(id, amount);
    } catch (err) {
      console.error("Error adjusting stock", err);
    }
  };

  // Computed Inventory Metrics
  const totalProducts = products.length;
  const infiniteProducts = products.filter(p => Boolean(p.unlimitedStock));
  const infiniteCount = infiniteProducts.length;

  const trackedProducts = products.filter(p => !p.unlimitedStock && !p.allowOversell && p.type !== 'service');
  const trackedProductsCount = trackedProducts.length;

  const physicalUnitsOnHand = trackedProducts.reduce((sum, p) => sum + Math.max(0, Number(p.stock || 0)), 0);
  const inventoryValuation = trackedProducts.reduce((sum, p) => sum + (Number(p.price || 0) * Math.max(0, Number(p.stock || 0))), 0);
  const averagePrice = products.length > 0 ? (products.reduce((sum, p) => sum + Number(p.price || 0), 0) / products.length) : 0;

  const lowStockProducts = products.filter(p => !p.unlimitedStock && !p.allowOversell && p.type !== 'service' && Number(p.stock) > 0 && Number(p.stock) <= 5);
  const lowStockCount = lowStockProducts.length;

  const outOfStockProducts = products.filter(p => !p.unlimitedStock && !p.allowOversell && p.type !== 'service' && Number(p.stock) <= 0);
  const outOfStockCount = outOfStockProducts.length;

  const inStockProducts = products.filter(p => p.unlimitedStock || p.allowOversell || Number(p.stock) > 5);
  const inStockCount = inStockProducts.length;

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      (p.sku && p.sku.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()));
    if (!matchesSearch) return false;

    const isUnlimited = Boolean(p.unlimitedStock || p.allowOversell || p.type === 'service');
    const isOutOfStock = !isUnlimited && Number(p.stock) <= 0;
    const isLowStock = !isUnlimited && Number(p.stock) > 0 && Number(p.stock) <= 5;
    const isInStock = isUnlimited || Number(p.stock) > 5;
    const isInfinite = Boolean(p.unlimitedStock);

    if (metricFilter === 'low_stock') return isLowStock;
    if (metricFilter === 'out_of_stock') return isOutOfStock;
    if (metricFilter === 'infinite') return isInfinite;
    if (metricFilter === 'in_stock') return isInStock;

    return true;
  });

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 md:p-12 pb-28 md:pb-12 custom-scrollbar">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header & Stats */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="text-3xl font-bold text-surface-100 mb-2">Inventory Management</h2>
            <p className="text-surface-400">Track and manage your POS products.</p>
          </div>
        </div>

        {/* Decoupled Sovereign Visual Component: InventoryMetricsView (protected from upstream overwrites) */}
        <InventoryMetricsView
          metrics={{
            totalProducts,
            totalCategories: categories.length,
            physicalUnitsOnHand,
            inventoryValuation,
            averagePrice,
            infiniteCount,
            lowStockCount,
            outOfStockCount,
          }}
          metricFilter={metricFilter}
          onSelectMetricFilter={setMetricFilter}
          filteredCount={filteredProducts.length}
        />

        {/* Search and Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-2 w-full sm:max-w-md relative flex-1">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
              <input 
                type="text" 
                placeholder="Search by name or SKU..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-surface-900 border border-surface-800 rounded-xl pl-10 pr-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
              />
            </div>
            <button 
              onClick={() => { setScannerTarget('search'); setIsScannerOpen(true); }}
              className="bg-surface-900 border border-surface-800 p-2.5 rounded-xl text-surface-400 hover:text-primary-500 hover:border-primary-500 transition-colors shrink-0"
              title="Scan Barcode to Search"
            >
              <ScanLine className="w-5 h-5" />
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            <button 
              onClick={() => setIsCategoryModalOpen(true)}
              className="flex items-center justify-center gap-2 bg-surface-900 border border-surface-800 hover:border-surface-700 text-surface-200 px-4 py-2.5 rounded-xl font-medium transition-colors whitespace-nowrap shrink-0"
              title="Manage Categories"
            >
              <Tag className="w-4 h-4 text-primary-400" />
              <span>Categories</span>
            </button>
            <button 
              onClick={() => setIsStorePagesModalOpen(true)}
              className="flex items-center justify-center gap-2 bg-surface-900 border border-surface-800 hover:border-surface-700 text-surface-200 px-4 py-2.5 rounded-xl font-medium transition-colors whitespace-nowrap shrink-0"
              title="Manage Store Pages (Public & Hidden Catalogs)"
            >
              <Store className="w-4 h-4 text-purple-400" />
              <span>Store Pages</span>
              {storePages.length > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-bold">
                  {storePages.length}
                </span>
              )}
            </button>
            <button 
              onClick={openNewProductModal}
              className="flex items-center justify-center gap-2 bg-primary-500 hover:bg-primary-400 text-surface-900 px-6 py-2.5 rounded-xl font-medium transition-all shadow-lg shadow-primary-500/20 whitespace-nowrap shrink-0"
            >
              <Plus className="w-5 h-5" /> Add Product
            </button>
          </div>
        </div>

        {/* Mobile Inventory Cards (Visible on screens < md) */}
        <div className="block md:hidden space-y-3">
          {filteredProducts.length === 0 ? (
            <div className="bg-surface-900 border border-surface-800 rounded-2xl p-8 text-center text-surface-500">
              <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No products found in inventory.</p>
            </div>
          ) : (
            filteredProducts.map(product => (
              <div key={`m-inv-${product.id}`} className="bg-surface-900 border border-surface-800 rounded-2xl p-4 shadow-lg space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      {product.imageUrl ? (
                        <img src={formatImageUrl(product.imageUrl)} referrerPolicy="no-referrer" alt={product.name} className="w-12 h-12 rounded-xl object-cover bg-surface-800 shrink-0 border border-surface-700" />
                      ) : (
                        <div className={`w-12 h-12 rounded-xl ${product.color || 'bg-primary-500'} bg-opacity-20 flex items-center justify-center shrink-0 border border-transparent`}>
                          <span className={`font-bold text-base ${product.color ? product.color.replace('bg-', 'text-') : 'text-primary-500'}`}>
                            {product.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                      {Array.isArray(product.images) && product.images.length > 1 && (
                        <span className="absolute -bottom-1 -right-1 bg-surface-900/95 text-primary-400 text-[9px] font-bold px-1 py-0.2 rounded-md border border-surface-700 shadow flex items-center gap-0.5" title={`${product.images.length} photos`}>
                          <Layers className="w-2.5 h-2.5" />
                          {product.images.length}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-surface-100 text-sm truncate">{product.name}</h4>
                      <p className="text-xs text-surface-400 font-mono mt-0.5">{product.sku ? `SKU: ${product.sku}` : product.category}</p>
                      <div className="flex items-center gap-1.5 flex-wrap mt-1">
                        {product.allowQuote && (
                          <>
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                              product.quoteOnly
                                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                            }`}>
                              {product.quoteOnly ? 'Quote Only' : 'Quotes Enabled'}
                            </span>
                            {product.quoteOnly && (
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                product.showPriceOnQuote
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-surface-800 text-surface-400 border border-surface-700'
                              }`}>
                                {product.showPriceOnQuote ? 'Price Visible' : 'Price Hidden'}
                              </span>
                            )}
                            {product.hideAddonsOnQuote && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-surface-800 text-surface-400 border border-surface-700">
                                Add-ons Hidden
                              </span>
                            )}
                          </>
                        )}
                        {product.modules && product.modules.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-purple-500/15 text-purple-300 border border-purple-500/30">
                            Modular ({product.modules.length})
                          </span>
                        )}
                        {product.storeIds && product.storeIds.length > 0 && !product.storeIds.includes('default') && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-purple-500/15 text-purple-300 border border-purple-500/30 flex items-center gap-1">
                            <EyeOff className="w-2.5 h-2.5" />
                            Unlisted Only
                          </span>
                        )}
                        {product.loyaltyEligible === false ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-surface-800 text-surface-400 border border-surface-700">
                            No Pts
                          </span>
                        ) : typeof product.loyaltyPoints === 'number' && product.loyaltyPoints > 0 ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                            <Star className="w-2.5 h-2.5 fill-amber-400" />
                            {product.loyaltyPoints} pts
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-black text-primary-400 text-base">${product.price.toFixed(2)}</p>
                    <span className="text-[10px] uppercase font-bold text-surface-500">{product.category}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-surface-800/80">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-surface-400">Stock:</span>
                    <div className="flex items-center bg-surface-950 border border-surface-800 rounded-lg overflow-hidden">
                      <button onClick={() => adjustStock(product.id, -1)} className="p-1.5 hover:bg-surface-800 text-surface-400">
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      {product.unlimitedStock ? (
                        <span className="w-8 text-center text-xs font-black text-emerald-400" title="Infinite Stock">∞</span>
                      ) : (
                        <span className={`w-8 text-center text-xs font-bold ${product.stock <= 0 ? 'text-red-400' : product.stock <= 5 ? 'text-amber-500' : 'text-surface-100'}`}>
                          {product.stock}
                        </span>
                      )}
                      <button onClick={() => adjustStock(product.id, 1)} className="p-1.5 hover:bg-surface-800 text-surface-400">
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openEditModal(product)}
                      className="p-2 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-lg text-xs font-semibold border border-surface-700 flex items-center gap-1"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-primary-400" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleDeleteProduct(product.id, product.name)}
                      className="p-2 bg-surface-800 hover:bg-red-500/20 text-red-400 rounded-lg border border-surface-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Inventory Table (Hidden on screens < md) */}
        <div className="hidden md:block bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-surface-800/50 border-b border-surface-800 text-surface-400 text-sm">
                  <th className="p-4 font-medium">Product Name</th>
                  <th className="p-4 font-medium">SKU</th>
                  <th className="p-4 font-medium">Category</th>
                  <th className="p-4 font-medium">Price</th>
                  <th className="p-4 font-medium">Stock Level</th>
                  <th className="p-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-800">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-surface-500">
                      <div className="flex flex-col items-center justify-center">
                        <Package className="w-12 h-12 mb-3 opacity-50" />
                        <p>No products found in inventory.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map(product => (
                    <tr key={product.id} className="hover:bg-surface-800/30 transition-colors group">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0">
                            {product.imageUrl ? (
                              <img src={formatImageUrl(product.imageUrl)} referrerPolicy="no-referrer" alt={product.name} className="w-10 h-10 rounded-lg object-cover bg-surface-800 shrink-0 border border-surface-700" />
                            ) : (
                              <div className={`w-10 h-10 rounded-lg ${product.color || 'bg-primary-500'} bg-opacity-20 flex items-center justify-center shrink-0 border border-transparent`}>
                                <span className={`font-bold ${product.color ? product.color.replace('bg-', 'text-') : 'text-primary-500'}`}>
                                  {product.name.charAt(0).toUpperCase()}
                                </span>
                              </div>
                            )}
                            {Array.isArray(product.images) && product.images.length > 1 && (
                              <span className="absolute -bottom-1 -right-1 bg-surface-900/95 text-primary-400 text-[8px] font-bold px-1 rounded border border-surface-700 shadow flex items-center gap-0.5" title={`${product.images.length} photos`}>
                                <Layers className="w-2 h-2" />
                                {product.images.length}
                              </span>
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-surface-100 flex items-center gap-2 flex-wrap">
                              <span>{product.name}</span>
                              {product.allowQuote && (
                                <>
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                    product.quoteOnly
                                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                      : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                                  }`}>
                                    {product.quoteOnly ? 'Quote Only' : 'Quotes Enabled'}
                                  </span>
                                  {product.quoteOnly && (
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                      product.showPriceOnQuote
                                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                        : 'bg-surface-800 text-surface-400 border border-surface-700'
                                    }`}>
                                      {product.showPriceOnQuote ? 'Price Visible' : 'Price Hidden'}
                                    </span>
                                  )}
                                  {product.hideAddonsOnQuote && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-surface-800 text-surface-400 border border-surface-700">
                                      Add-ons Hidden
                                    </span>
                                  )}
                                </>
                              )}
                              {product.modules && product.modules.length > 0 && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-500/15 text-purple-300 border border-purple-500/30">
                                  Modular ({product.modules.length})
                                </span>
                              )}
                              {product.storeIds && product.storeIds.length > 0 && !product.storeIds.includes('default') && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-500/15 text-purple-300 border border-purple-500/30 inline-flex items-center gap-1">
                                  <EyeOff className="w-3 h-3" />
                                  Unlisted Only
                                </span>
                              )}
                              {product.loyaltyEligible === false ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-surface-800 text-surface-400 border border-surface-700">
                                  No Points
                                </span>
                              ) : typeof product.loyaltyPoints === 'number' && product.loyaltyPoints > 0 ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30 inline-flex items-center gap-1">
                                  <Star className="w-3 h-3 fill-amber-400" />
                                  {product.loyaltyPoints} pts
                                </span>
                              ) : null}
                            </p>
                            {product.stock <= 0 && !product.unlimitedStock && <p className="text-xs text-red-400 flex items-center gap-1 mt-0.5"><AlertCircle className="w-3 h-3"/> Out of Stock</p>}
                            {product.unlimitedStock && <p className="text-[11px] text-emerald-400 font-bold flex items-center gap-1 mt-0.5">∞ Unlimited Stock</p>}
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-surface-300 text-sm font-mono">{product.sku || '-'}</td>
                      <td className="p-4 text-surface-400 text-sm">{product.category}</td>
                      <td className="p-4 font-medium text-surface-100">${product.price.toFixed(2)}</td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <button onClick={() => adjustStock(product.id, -1)} className="p-1.5 hover:bg-surface-700 text-surface-400 hover:text-surface-200 rounded-lg transition-colors border border-surface-700">
                            <Minus className="w-4 h-4" />
                          </button>
                          {product.unlimitedStock ? (
                            <span className="w-8 text-center font-black text-sm text-emerald-400" title="Infinite Stock">∞</span>
                          ) : (
                            <span className={`w-8 text-center font-medium ${product.stock <= 0 ? 'text-red-400' : product.stock <= 5 ? 'text-amber-500' : 'text-surface-100'}`}>
                              {product.stock}
                            </span>
                          )}
                          <button onClick={() => adjustStock(product.id, 1)} className="p-1.5 hover:bg-surface-700 text-surface-400 hover:text-surface-200 rounded-lg transition-colors border border-surface-700">
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={() => openEditModal(product)}
                            className="p-2 text-surface-400 hover:text-primary-400 hover:bg-primary-500/10 rounded-lg transition-colors"
                            title="Edit Product"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDeleteProduct(product.id, product.name)}
                            className="p-2 text-surface-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                            title="Delete Product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Product Modal */}
      {isProductModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[100]">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-surface-100">{editingProduct ? 'Edit Product' : 'Add New Product'}</h2>
              <button onClick={() => setIsProductModalOpen(false)} className="text-surface-500 hover:text-surface-200">
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-surface-400 mb-1">Product Name *</label>
                <input 
                  type="text" 
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Price ($) *</label>
                  <input 
                    type="number" 
                    step="0.01"
                    required
                    value={price}
                    onChange={e => setPrice(e.target.value)}
                    className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-medium text-surface-400">Stock Count</label>
                    {unlimitedStock && (
                      <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        ∞ Infinite Stock
                      </span>
                    )}
                  </div>
                  {unlimitedStock ? (
                    <div className="w-full bg-surface-950 border border-emerald-500/30 rounded-lg px-4 py-2.5 text-emerald-400 text-sm font-semibold flex items-center justify-between">
                      <span>Always In Stock</span>
                      <span className="text-xs text-surface-500 font-normal">Infinite</span>
                    </div>
                  ) : (
                    <input 
                      type="number" 
                      value={stock}
                      onChange={e => setStock(e.target.value)}
                      className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500"
                    />
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-sm font-medium text-surface-400 mb-1">SKU / Barcode</label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={sku}
                      onChange={e => setSku(e.target.value)}
                      className="flex-1 bg-surface-950 border border-surface-800 rounded-lg px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500"
                    />
                    <button 
                      type="button"
                      onClick={() => { setScannerTarget('sku'); setIsScannerOpen(true); }}
                      className="bg-surface-800 hover:bg-surface-700 text-surface-300 p-2.5 rounded-lg transition-colors border border-surface-700"
                      title="Scan Barcode"
                    >
                      <ScanLine className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-medium text-surface-400">Category</label>
                    <button
                      type="button"
                      onClick={() => setIsCategoryModalOpen(true)}
                      className="text-xs text-primary-400 hover:text-primary-300 font-semibold"
                    >
                      Manage
                    </button>
                  </div>
                  <select 
                    value={category}
                    onChange={e => {
                      if (e.target.value === '__NEW__') {
                        setIsCategoryModalOpen(true);
                      } else {
                        setCategory(e.target.value);
                      }
                    }}
                    className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500"
                  >
                    {categoryOptions.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                    <option value="__NEW__">+ Add New Category...</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-400 mb-1">Description (Optional)</label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Product details, specifications, sizing, materials, etc. Displayed when customers click the item in the store."
                  className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 text-sm resize-y"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <label className="block text-sm font-medium text-surface-400">Product Images</label>
                    {images.length > 0 && (
                      <span className="px-2 py-0.5 text-[11px] font-semibold bg-primary-500/10 text-primary-400 border border-primary-500/20 rounded-full">
                        {images.length} {images.length === 1 ? 'image' : 'images (slideshow)'}
                      </span>
                    )}
                  </div>
                  {images.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setImages([]);
                        setImageUrl('');
                        setPreviewImageIndex(0);
                      }}
                      className="text-xs text-red-400 hover:text-red-300 font-medium"
                    >
                      Clear All
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {/* Slideshow Preview if images exist */}
                  {images.length > 0 ? (
                    <div className="space-y-2">
                      <div className="relative group rounded-xl overflow-hidden border border-surface-700 bg-surface-950 aspect-video flex items-center justify-center">
                        <img 
                          src={formatImageUrl(images[previewImageIndex] || images[0])} 
                          alt="Product preview" 
                          className="w-full h-full object-contain" 
                        />

                        {/* Slide counter & Primary badge */}
                        <div className="absolute top-2 left-2 flex items-center gap-1.5">
                          {previewImageIndex === 0 && (
                            <span className="px-2 py-0.5 bg-primary-500/90 text-surface-950 text-[10px] font-bold rounded-md shadow flex items-center gap-1">
                              <Star className="w-3 h-3 fill-current" /> Cover Image
                            </span>
                          )}
                          <span className="px-2 py-0.5 bg-surface-900/80 backdrop-blur-md text-surface-200 text-[10px] font-mono rounded-md border border-surface-700 shadow">
                            {previewImageIndex + 1} / {images.length}
                          </span>
                        </div>

                        {/* Prev / Next slideshow arrows */}
                        {images.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => setPreviewImageIndex(prev => (prev > 0 ? prev - 1 : images.length - 1))}
                              className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-surface-900/80 hover:bg-surface-800 text-surface-200 border border-surface-700 shadow-lg transition-opacity opacity-0 group-hover:opacity-100"
                              title="Previous image"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewImageIndex(prev => (prev < images.length - 1 ? prev + 1 : 0))}
                              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-surface-900/80 hover:bg-surface-800 text-surface-200 border border-surface-700 shadow-lg transition-opacity opacity-0 group-hover:opacity-100"
                              title="Next image"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>

                      {/* Thumbnail strip & ordering */}
                      <div className="flex items-center gap-2 overflow-x-auto pb-1.5 pt-0.5 custom-scrollbar">
                        {images.map((imgUrl, idx) => (
                          <div 
                            key={`thumb-${idx}`}
                            className={`relative group/thumb shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                              previewImageIndex === idx 
                                ? 'border-primary-500 ring-2 ring-primary-500/30' 
                                : 'border-surface-700 hover:border-surface-500'
                            }`}
                            onClick={() => setPreviewImageIndex(idx)}
                          >
                            <img 
                              src={formatImageUrl(imgUrl)} 
                              alt={`Thumbnail ${idx + 1}`} 
                              className="w-full h-full object-cover" 
                            />
                            {idx === 0 && (
                              <div className="absolute top-0.5 left-0.5 bg-primary-500 text-surface-950 p-0.5 rounded shadow">
                                <Star className="w-2.5 h-2.5 fill-current" />
                              </div>
                            )}

                            {/* Quick thumbnail actions on hover */}
                            <div className="absolute inset-0 bg-surface-950/80 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center gap-1">
                              {idx !== 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSetPrimaryImage(idx);
                                  }}
                                  title="Set as primary cover"
                                  className="p-1 bg-surface-800 hover:bg-surface-700 text-amber-400 rounded"
                                >
                                  <Star className="w-3 h-3" />
                                </button>
                              )}
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMoveImage(idx, idx - 1);
                                  }}
                                  title="Move left"
                                  className="p-1 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded"
                                >
                                  <ChevronLeft className="w-3 h-3" />
                                </button>
                              )}
                              {idx < images.length - 1 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMoveImage(idx, idx + 1);
                                  }}
                                  title="Move right"
                                  className="p-1 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded"
                                >
                                  <ChevronRight className="w-3 h-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveImage(idx);
                                }}
                                title="Delete image"
                                className="p-1 bg-red-600/80 hover:bg-red-600 text-white rounded"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}

                        {/* Add more button tile in the thumbnail row */}
                        <button
                          type="button"
                          onClick={() => !isUploadingImage && fileInputRef.current?.click()}
                          disabled={isUploadingImage}
                          className="shrink-0 w-16 h-16 rounded-lg border-2 border-dashed border-surface-700 hover:border-primary-500/60 bg-surface-950/60 hover:bg-surface-900/60 flex flex-col items-center justify-center gap-0.5 text-surface-400 hover:text-primary-400 transition-colors"
                          title="Upload more images"
                        >
                          <Plus className="w-4 h-4" />
                          <span className="text-[9px] font-bold">Add</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Initial Upload trigger when no images exist */
                    <div 
                      onClick={() => !isUploadingImage && fileInputRef.current?.click()}
                      className="border-2 border-dashed border-surface-800 hover:border-primary-500/60 rounded-xl p-5 text-center cursor-pointer transition-all bg-surface-950/60 hover:bg-surface-900/60 flex flex-col items-center justify-center gap-2"
                    >
                      {isUploadingImage ? (
                        <div className="flex items-center gap-2 text-primary-400 py-2">
                          <div className="w-5 h-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                          <span className="text-sm font-medium">Uploading & compressing...</span>
                        </div>
                      ) : (
                        <>
                          <div className="w-10 h-10 rounded-full bg-surface-800 flex items-center justify-center text-primary-400 border border-surface-700">
                            <Upload className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-surface-200">
                              Upload images from device (select multiple)
                            </p>
                            <p className="text-xs text-surface-500 mt-0.5">
                              PNG, JPG, WEBP — upload multiple images to create a slideshow
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Hidden Native File Input with MULTIPLE enabled */}
                  <input 
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    multiple
                    onChange={handleImageFileChange}
                    className="hidden"
                  />

                  {/* Add URL input */}
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
                      <input 
                        type="url"
                        value={newImageUrlInput}
                        onChange={e => setNewImageUrlInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddImageUrl();
                          }
                        }}
                        placeholder="Add image via URL (Google Drive link OK)..."
                        className="w-full bg-surface-950 border border-surface-800 rounded-lg pl-9 pr-4 py-2 text-xs text-surface-200 focus:outline-none focus:border-primary-500 transition-colors"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddImageUrl}
                      disabled={!newImageUrlInput.trim()}
                      className="px-3 py-2 bg-surface-800 hover:bg-surface-700 disabled:opacity-50 text-surface-200 rounded-lg text-xs font-semibold border border-surface-700 flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add URL
                    </button>
                    <button
                      type="button"
                      onClick={() => !isUploadingImage && fileInputRef.current?.click()}
                      disabled={isUploadingImage}
                      className="px-3 py-2 bg-primary-500/10 hover:bg-primary-500/20 text-primary-400 rounded-lg text-xs font-semibold border border-primary-500/30 flex items-center gap-1 shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload
                    </button>
                  </div>

                  {/* Auto-Cycle Images / Slideshow Toggle & Speed */}
                  <div className="mt-3 p-3 bg-surface-950/80 rounded-xl border border-surface-800/80 flex items-center justify-between gap-3">
                    <label className="flex items-center gap-3 cursor-pointer select-none">
                      <div className="relative">
                        <input 
                          type="checkbox" 
                          checked={autoCycleImages}
                          onChange={(e) => setAutoCycleImages(e.target.checked)}
                          className="sr-only"
                        />
                        <div className={`block w-11 h-6 rounded-full transition-colors ${autoCycleImages ? 'bg-primary-500' : 'bg-surface-800'}`}></div>
                        <div className={`absolute left-0.5 top-0.5 bg-white w-5 h-5 rounded-full transition-transform ${autoCycleImages ? 'translate-x-5' : 'translate-x-0'}`}></div>
                      </div>
                      <div>
                        <span className="text-surface-100 font-semibold text-xs block">Auto-Cycle Images Slideshow</span>
                        <span className="text-surface-500 text-[11px]">Automatically cycle through photos on hover or slideshow timer</span>
                      </div>
                    </label>
                    {autoCycleImages && (
                      <div className="flex items-center gap-1.5 shrink-0 bg-surface-900 border border-surface-700/60 px-2 py-1 rounded-lg">
                        <span className="text-[11px] text-surface-400 font-medium">Speed:</span>
                        <select
                          value={cycleInterval}
                          onChange={(e) => setCycleInterval(Number(e.target.value) || 3)}
                          className="bg-transparent text-primary-400 text-xs font-bold outline-none cursor-pointer"
                        >
                          <option value={2} className="bg-surface-900 text-surface-200">2s (Fast)</option>
                          <option value={3} className="bg-surface-900 text-surface-200">3s (Standard)</option>
                          <option value={4} className="bg-surface-900 text-surface-200">4s (Relaxed)</option>
                          <option value={5} className="bg-surface-900 text-surface-200">5s (Slow)</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-400 mb-1">Stripe Payment Link (Optional)</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <LinkIcon className="h-5 w-5 text-surface-500" />
                  </div>
                  <input
                    type="url"
                    className="w-full bg-surface-950 border border-surface-800 rounded-lg pl-10 pr-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                    placeholder="https://buy.stripe.com/..."
                    value={stripePaymentLink}
                    onChange={e => setStripePaymentLink(e.target.value)}
                  />
                </div>
                <p className="mt-1 text-xs text-surface-500">Bypasses built-in cart and sends users directly to Stripe.</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-400 mb-1">Optional Subscription Link (e.g. Maintenance)</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <LinkIcon className="h-5 w-5 text-surface-500" />
                  </div>
                  <input
                    type="url"
                    className="w-full bg-surface-950 border border-surface-800 rounded-lg pl-10 pr-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                    placeholder="https://buy.stripe.com/..."
                    value={subscriptionPaymentLink}
                    onChange={e => setSubscriptionPaymentLink(e.target.value)}
                  />
                </div>
              </div>
              {subscriptionPaymentLink && (
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Subscription Toggle Text</label>
                  <input
                    type="text"
                    className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                    placeholder="e.g. Include $75/mo Maintenance Package"
                    value={subscriptionText}
                    onChange={e => setSubscriptionText(e.target.value)}
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-surface-400 mb-1">Redirect URL (Optional)</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <LinkIcon className="h-5 w-5 text-surface-500" />
                  </div>
                  <input
                    type="text"
                    className="w-full bg-surface-950 border border-surface-800 rounded-lg pl-10 pr-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                    placeholder="/platform"
                    value={redirectUrl}
                    onChange={e => setRedirectUrl(e.target.value)}
                  />
                </div>
                <p className="text-xs text-surface-500 mt-2">If provided, clicking this item in the store will navigate to this URL instead of opening the cart.</p>
              </div>
              <label className="flex items-center gap-3 mt-4 cursor-pointer mb-2">
                <div className="relative">
                  <input 
                    type="checkbox" 
                    checked={unlimitedStock}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setUnlimitedStock(checked);
                      if (checked) {
                        setAllowOversell(true);
                      }
                    }}
                    className="sr-only"
                  />
                  <div className={`block w-14 h-8 rounded-full transition-colors ${unlimitedStock ? 'bg-emerald-500' : 'bg-surface-800'}`}></div>
                  <div className={`absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${unlimitedStock ? 'translate-x-6' : 'translate-x-0'}`}></div>
                </div>
                <div>
                  <span className="text-surface-100 font-medium block flex items-center gap-1.5">
                    Infinite Stock / Always Available
                    {unlimitedStock && <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">Active</span>}
                  </span>
                  <span className="text-surface-500 text-sm">Keep item permanently available on the store without tracking stock count or auto-removing</span>
                </div>
              </label>
              <label className="flex items-center gap-3 mt-2 cursor-pointer mb-6">
                <div className="relative">
                  <input 
                    type="checkbox" 
                    checked={deliveryAvailable}
                    onChange={(e) => setDeliveryAvailable(e.target.checked)}
                    className="sr-only"
                  />
                  <div className={`block w-14 h-8 rounded-full transition-colors ${deliveryAvailable ? 'bg-purple-500' : 'bg-surface-800'}`}></div>
                  <div className={`absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${deliveryAvailable ? 'translate-x-6' : 'translate-x-0'}`}></div>
                </div>
                <div>
                  <span className="text-surface-100 font-medium block">Enable Delivery</span>
                  <span className="text-surface-500 text-sm">Allow customers to request local delivery for this item</span>
                </div>
              </label>
              
              <label className="flex items-center gap-3 mt-2 cursor-pointer mb-2">
                <div className="relative">
                  <input 
                    type="checkbox" 
                    checked={shippingAvailable}
                    onChange={(e) => setShippingAvailable(e.target.checked)}
                    className="sr-only"
                  />
                  <div className={`block w-14 h-8 rounded-full transition-colors ${shippingAvailable ? 'bg-blue-500' : 'bg-surface-800'}`}></div>
                  <div className={`absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${shippingAvailable ? 'translate-x-6' : 'translate-x-0'}`}></div>
                </div>
                <div>
                  <span className="text-surface-100 font-medium block">Enable Postage/Shipping</span>
                  <span className="text-surface-500 text-sm">Allow customers to request shipping for this item</span>
                </div>
              </label>

              {shippingAvailable && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-surface-950 rounded-xl border border-surface-800 mb-6">
                  <div className="col-span-2 sm:col-span-4">
                    <p className="text-sm font-medium text-surface-300">Package Dimensions for Shippo</p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-surface-400 mb-1">Length (in)</label>
                    <input 
                      type="number" step="0.1"
                      value={shippoLength} onChange={e => setShippoLength(e.target.value)}
                      className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-surface-400 mb-1">Width (in)</label>
                    <input 
                      type="number" step="0.1"
                      value={shippoWidth} onChange={e => setShippoWidth(e.target.value)}
                      className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-surface-400 mb-1">Height (in)</label>
                    <input 
                      type="number" step="0.1"
                      value={shippoHeight} onChange={e => setShippoHeight(e.target.value)}
                      className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-surface-400 mb-1">Weight (lb)</label>
                    <input 
                      type="number" step="0.1"
                      value={shippoWeight} onChange={e => setShippoWeight(e.target.value)}
                      className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              )}

              {/* Quote / Scope Inquiry Settings */}
              <div className="pt-4 border-t border-surface-800 space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <div className="relative">
                    <input 
                      type="checkbox" 
                      checked={allowQuote}
                      onChange={(e) => setAllowQuote(e.target.checked)}
                      className="sr-only"
                    />
                    <div className={`block w-14 h-8 rounded-full transition-colors ${allowQuote ? 'bg-sky-500' : 'bg-surface-800'}`}></div>
                    <div className={`absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${allowQuote ? 'translate-x-6' : 'translate-x-0'}`}></div>
                  </div>
                  <div>
                    <span className="text-surface-100 font-medium block">Enable Scope Inquiries & Quotes</span>
                    <span className="text-surface-500 text-sm">Allow clients to submit a formal scope inquiry or quote request for this item</span>
                  </div>
                </label>

                {allowQuote && (
                  <div className="space-y-3 ml-4 sm:ml-6">
                    <label className="flex items-center gap-3 cursor-pointer p-3 bg-surface-950 rounded-xl border border-surface-800">
                      <div className="relative">
                        <input 
                          type="checkbox" 
                          checked={quoteOnly}
                          onChange={(e) => setQuoteOnly(e.target.checked)}
                          className="sr-only"
                        />
                        <div className={`block w-14 h-8 rounded-full transition-colors ${quoteOnly ? 'bg-amber-500' : 'bg-surface-800'}`}></div>
                        <div className={`absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${quoteOnly ? 'translate-x-6' : 'translate-x-0'}`}></div>
                      </div>
                      <div>
                        <span className="text-surface-100 font-medium block text-sm">Quote Only (Require Scope Inquiry)</span>
                        <span className="text-surface-400 text-xs">Replaces direct Add-to-Cart purchase with a formal "Request Quote" button</span>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer p-3 bg-surface-950 rounded-xl border border-surface-800">
                      <div className="relative">
                        <input 
                          type="checkbox" 
                          checked={showPriceOnQuote}
                          onChange={(e) => setShowPriceOnQuote(e.target.checked)}
                          className="sr-only"
                        />
                        <div className={`block w-14 h-8 rounded-full transition-colors ${showPriceOnQuote ? 'bg-emerald-500' : 'bg-surface-800'}`}></div>
                        <div className={`absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${showPriceOnQuote ? 'translate-x-6' : 'translate-x-0'}`}></div>
                      </div>
                      <div>
                        <span className="text-surface-100 font-medium block text-sm">Show Price on Item When Quoted</span>
                        <span className="text-surface-400 text-xs">Display starting / estimated price to customers (if disabled, displays "Quote on Request")</span>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer p-3 bg-surface-950 rounded-xl border border-surface-800">
                      <div className="relative">
                        <input 
                          type="checkbox" 
                          checked={hideAddonsOnQuote}
                          onChange={(e) => setHideAddonsOnQuote(e.target.checked)}
                          className="sr-only"
                        />
                        <div className={`block w-14 h-8 rounded-full transition-colors ${hideAddonsOnQuote ? 'bg-purple-500' : 'bg-surface-800'}`}></div>
                        <div className={`absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${hideAddonsOnQuote ? 'translate-x-6' : 'translate-x-0'}`}></div>
                      </div>
                      <div>
                        <span className="text-surface-100 font-medium block text-sm">Hide Add-Ons & Sub-Items on Quotes</span>
                        <span className="text-surface-400 text-xs">Do not prompt or show add-on options when clients request a quote for this item</span>
                      </div>
                    </label>
                  </div>
                )}
              </div>

              {/* Configuration Options & Add-Ons (Apparel & Custom Variants) */}
              <div className="mt-6 pt-6 border-t border-surface-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-surface-100 flex items-center gap-2">
                      <Palette className="w-5 h-5 text-pink-400" />
                      Configuration Options & Variants
                    </h3>
                    <p className="text-xs text-surface-400 mt-0.5">
                      Configure clothing-style color swatches, sizes, or custom upgrades. Options recalculate live on the storefront.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const newOpt: any = {
                          id: `opt-color-${Date.now()}`,
                          name: 'Color',
                          type: 'color',
                          required: true,
                          choices: [
                            { id: `c-${Date.now()}-1`, label: 'Black', colorCode: '#111827', priceAdjustment: 0, imageIndex: 0 },
                            { id: `c-${Date.now()}-2`, label: 'White', colorCode: '#FFFFFF', priceAdjustment: 0, imageIndex: images.length > 1 ? 1 : 0 },
                            { id: `c-${Date.now()}-3`, label: 'Heather Grey', colorCode: '#9CA3AF', priceAdjustment: 0, imageIndex: images.length > 2 ? 2 : 0 },
                            { id: `c-${Date.now()}-4`, label: 'Midnight Navy', colorCode: '#1E3A8A', priceAdjustment: 0, imageIndex: images.length > 3 ? 3 : 0 },
                            { id: `c-${Date.now()}-5`, label: 'Crimson Red', colorCode: '#DC2626', priceAdjustment: 0, imageIndex: images.length > 4 ? 4 : 0 },
                          ]
                        };
                        setModules([...modules, newOpt]);
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 bg-pink-500/10 hover:bg-pink-500/20 text-pink-400 border border-pink-500/30 rounded-lg text-xs font-bold transition-all shadow-sm"
                      title="1-click add apparel color swatches"
                    >
                      <Palette className="w-3.5 h-3.5" />
                      + Add Colors
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const newOpt: any = {
                          id: `opt-size-${Date.now()}`,
                          name: 'Size',
                          type: 'size',
                          required: true,
                          choices: [
                            { id: `s-${Date.now()}-1`, label: 'XS', priceAdjustment: 0 },
                            { id: `s-${Date.now()}-2`, label: 'S', priceAdjustment: 0 },
                            { id: `s-${Date.now()}-3`, label: 'M', priceAdjustment: 0 },
                            { id: `s-${Date.now()}-4`, label: 'L', priceAdjustment: 0 },
                            { id: `s-${Date.now()}-5`, label: 'XL', priceAdjustment: 0 },
                            { id: `s-${Date.now()}-6`, label: '2XL', priceAdjustment: 2.00 },
                            { id: `s-${Date.now()}-7`, label: '3XL', priceAdjustment: 3.00 },
                          ]
                        };
                        setModules([...modules, newOpt]);
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg text-xs font-bold transition-all shadow-sm"
                      title="1-click add standard clothing sizes"
                    >
                      <Shirt className="w-3.5 h-3.5" />
                      + Add Sizes
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const newOpt: any = {
                          id: `opt-custom-${Date.now()}`,
                          name: 'Style',
                          type: 'select',
                          required: false,
                          choices: [
                            { id: `ch-${Date.now()}-1`, label: 'Standard Fit', priceAdjustment: 0 },
                            { id: `ch-${Date.now()}-2`, label: 'Oversized Fit', priceAdjustment: 0 },
                          ]
                        };
                        setModules([...modules, newOpt]);
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/30 rounded-lg text-xs font-semibold transition-all shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      + Custom
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const newId = `opt-addon-${Date.now()}`;
                        setModules([...modules, { id: newId, name: '', type: 'checkbox', category: 'Option', price: 0, description: '' }]);
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-300 border border-surface-700 rounded-lg text-xs font-medium transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      + Add-On
                    </button>
                  </div>
                </div>
                
                {modules.length > 0 ? (
                  <div className="space-y-4">
                    {modules.map((mod: any, index: number) => {
                      const isVariant = mod.type === 'color' || mod.type === 'size' || mod.type === 'select' || (Array.isArray(mod.choices) && mod.choices.length > 0);
                      const isColor = mod.type === 'color';
                      const isSize = mod.type === 'size';

                      return (
                        <div key={mod.id || index} className="p-4 bg-surface-950 border border-surface-800 rounded-2xl relative space-y-4">
                          {/* Option Header */}
                          <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-surface-800/80">
                            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                              {isColor ? (
                                <Palette className="w-4 h-4 text-pink-400 shrink-0" />
                              ) : isSize ? (
                                <Shirt className="w-4 h-4 text-blue-400 shrink-0" />
                              ) : (
                                <Tag className="w-4 h-4 text-purple-400 shrink-0" />
                              )}
                              <input
                                type="text"
                                value={mod.name}
                                onChange={e => {
                                  const newMods = [...modules];
                                  newMods[index].name = e.target.value;
                                  setModules(newMods);
                                }}
                                className="bg-surface-900 border border-surface-700 rounded-lg px-3 py-1.5 text-sm font-bold text-surface-100 focus:border-primary-500 outline-none w-full max-w-xs"
                                placeholder="Option Name (e.g. Color, Size, Fit)"
                              />
                            </div>

                            <div className="flex items-center gap-3">
                              {/* Option Type Selector */}
                              <select
                                value={mod.type || (isVariant ? 'select' : 'checkbox')}
                                onChange={e => {
                                  const newMods = [...modules];
                                  const newType = e.target.value as any;
                                  newMods[index].type = newType;
                                  if ((newType === 'color' || newType === 'size' || newType === 'select') && (!newMods[index].choices || newMods[index].choices.length === 0)) {
                                    newMods[index].choices = [
                                      { id: `c-${Date.now()}-1`, label: newType === 'color' ? 'Black' : (newType === 'size' ? 'M' : 'Option 1'), colorCode: '#111827', priceAdjustment: 0 }
                                    ];
                                  }
                                  setModules(newMods);
                                }}
                                className="bg-surface-900 border border-surface-700 text-surface-200 text-xs rounded-lg px-2.5 py-1.5 outline-none font-medium"
                              >
                                <option value="color">🎨 Color Swatches</option>
                                <option value="size">👕 Size Pills</option>
                                <option value="select">📋 Dropdown / Choices</option>
                                <option value="checkbox">☑️ Checkbox Add-On</option>
                              </select>

                              {/* Required toggle */}
                              {isVariant && (
                                <label className="flex items-center gap-1.5 text-xs text-surface-400 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={!!mod.required}
                                    onChange={e => {
                                      const newMods = [...modules];
                                      newMods[index].required = e.target.checked;
                                      setModules(newMods);
                                    }}
                                    className="w-3.5 h-3.5 text-primary-500 rounded bg-surface-900 border-surface-700"
                                  />
                                  <span>Required</span>
                                </label>
                              )}

                              {/* Remove Option */}
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Remove option "${mod.name || 'Untitled'}"?`)) {
                                    const newMods = [...modules];
                                    newMods.splice(index, 1);
                                    setModules(newMods);
                                  }
                                }}
                                className="p-1.5 text-surface-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                                title="Delete option"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Variant Choices Builder (for Color, Size, and Choices) */}
                          {isVariant ? (
                            <div className="space-y-3">
                              <div className="flex items-center justify-between text-xs text-surface-400">
                                <span>{isColor ? 'Color Swatches & Associated Photos' : isSize ? 'Size Choices & Price Adjustments' : 'Option Choices'}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newMods = [...modules];
                                    if (!Array.isArray(newMods[index].choices)) newMods[index].choices = [];
                                    newMods[index].choices.push({
                                      id: `ch-${Date.now()}-${newMods[index].choices.length + 1}`,
                                      label: isColor ? 'New Color' : isSize ? 'XL' : 'New Choice',
                                      colorCode: isColor ? '#3B82F6' : undefined,
                                      priceAdjustment: 0,
                                      imageIndex: isColor && images.length > 0 ? 0 : undefined
                                    });
                                    setModules(newMods);
                                  }}
                                  className="text-primary-400 hover:text-primary-300 font-bold flex items-center gap-1"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  Add {isColor ? 'Color' : isSize ? 'Size' : 'Choice'}
                                </button>
                              </div>

                              <div className="space-y-2">
                                {(mod.choices || []).map((choice: any, cIdx: number) => (
                                  <div key={choice.id || cIdx} className="p-2.5 bg-surface-900 border border-surface-800 rounded-xl flex items-center gap-3 flex-wrap">
                                    {/* Color Swatch Picker */}
                                    {isColor && (
                                      <div className="flex items-center gap-2 shrink-0">
                                        <div className="relative">
                                          <input
                                            type="color"
                                            value={choice.colorCode || '#111827'}
                                            onChange={e => {
                                              const newMods = [...modules];
                                              newMods[index].choices[cIdx].colorCode = e.target.value;
                                              setModules(newMods);
                                            }}
                                            className="w-8 h-8 rounded-full border border-surface-700 cursor-pointer overflow-hidden opacity-0 absolute inset-0 z-10"
                                            title="Click to pick custom color"
                                          />
                                          <div 
                                            className="w-8 h-8 rounded-full border-2 border-surface-600 shadow-inner flex items-center justify-center pointer-events-none"
                                            style={{ backgroundColor: choice.colorCode || '#111827' }}
                                          />
                                        </div>

                                        {/* Quick Palette Chips */}
                                        <div className="flex items-center gap-1">
                                          {[
                                            { name: 'Black', hex: '#111827' },
                                            { name: 'White', hex: '#FFFFFF' },
                                            { name: 'Heather Grey', hex: '#9CA3AF' },
                                            { name: 'Midnight Navy', hex: '#1E3A8A' },
                                            { name: 'Crimson Red', hex: '#DC2626' },
                                            { name: 'Forest Green', hex: '#166534' },
                                            { name: 'Sand Khaki', hex: '#D4D4D8' }
                                          ].map(quickColor => (
                                            <button
                                              key={quickColor.hex}
                                              type="button"
                                              onClick={() => {
                                                const newMods = [...modules];
                                                newMods[index].choices[cIdx].colorCode = quickColor.hex;
                                                if (!choice.label || choice.label === 'New Color') {
                                                  newMods[index].choices[cIdx].label = quickColor.name;
                                                }
                                                setModules(newMods);
                                              }}
                                              className="w-4 h-4 rounded-full border border-surface-700 hover:scale-125 transition-transform"
                                              style={{ backgroundColor: quickColor.hex }}
                                              title={quickColor.name}
                                            />
                                          ))}
                                        </div>
                                      </div>
                                    )}

                                    {/* Label */}
                                    <div className="flex-1 min-w-[120px]">
                                      <input
                                        type="text"
                                        value={choice.label}
                                        onChange={e => {
                                          const newMods = [...modules];
                                          newMods[index].choices[cIdx].label = e.target.value;
                                          setModules(newMods);
                                        }}
                                        className="w-full bg-surface-950 border border-surface-700/80 rounded-lg px-2.5 py-1.5 text-xs text-surface-100 focus:border-primary-500 outline-none"
                                        placeholder={isColor ? 'Color name (e.g. Obsidian Black)' : isSize ? 'Size (e.g. XL)' : 'Choice label'}
                                      />
                                    </div>

                                    {/* Price Adjustment */}
                                    <div className="flex items-center gap-1 shrink-0">
                                      <span className="text-xs text-surface-400">+$</span>
                                      <input
                                        type="number"
                                        step="0.01"
                                        value={choice.priceAdjustment ?? 0}
                                        onChange={e => {
                                          const newMods = [...modules];
                                          newMods[index].choices[cIdx].priceAdjustment = parseFloat(e.target.value) || 0;
                                          setModules(newMods);
                                        }}
                                        className="w-20 bg-surface-950 border border-surface-700/80 rounded-lg px-2 py-1.5 text-xs text-surface-100 focus:border-primary-500 outline-none text-right font-mono"
                                        title="Price adjustment for this choice"
                                      />
                                    </div>

                                    {/* Photo Link Selector (for Color variants) */}
                                    {isColor && images.length > 0 && (
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <ImageIcon className="w-3.5 h-3.5 text-surface-500" />
                                        <select
                                          value={choice.imageIndex ?? ''}
                                          onChange={e => {
                                            const newMods = [...modules];
                                            const val = e.target.value === '' ? undefined : Number(e.target.value);
                                            newMods[index].choices[cIdx].imageIndex = val;
                                            if (val !== undefined && images[val]) {
                                              newMods[index].choices[cIdx].imageUrl = images[val];
                                            } else {
                                              delete newMods[index].choices[cIdx].imageUrl;
                                            }
                                            setModules(newMods);
                                          }}
                                          className="bg-surface-950 border border-surface-700/80 text-surface-200 text-xs rounded-lg px-2 py-1.5 outline-none max-w-[130px]"
                                          title="Switch to this photo when customer selects this color"
                                        >
                                          <option value="">No linked photo</option>
                                          {images.map((_, imgIdx) => (
                                            <option key={imgIdx} value={imgIdx}>
                                              Photo #{imgIdx + 1} {imgIdx === 0 ? '(Cover)' : ''}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    )}

                                    {/* Remove Choice */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const newMods = [...modules];
                                        newMods[index].choices.splice(cIdx, 1);
                                        setModules(newMods);
                                      }}
                                      className="p-1 text-surface-500 hover:text-red-400 rounded transition-colors ml-auto"
                                      title="Remove choice"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            /* Simple / Legacy Add-On Form */
                            <div className="space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-medium text-surface-400 mb-1">Add-On Price ($) - 0.00 if included</label>
                                  <input
                                    type="number" step="0.01"
                                    value={mod.price ?? 0}
                                    onChange={e => {
                                      const newMods = [...modules];
                                      newMods[index].price = parseFloat(e.target.value) || 0;
                                      setModules(newMods);
                                    }}
                                    className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 focus:border-primary-500 outline-none text-sm"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-surface-400 mb-1">Optional Subscription Text</label>
                                  <input
                                    type="text"
                                    value={mod.subscriptionText || ''}
                                    onChange={e => {
                                      const newMods = [...modules];
                                      newMods[index].subscriptionText = e.target.value;
                                      setModules(newMods);
                                    }}
                                    className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 focus:border-primary-500 outline-none text-sm"
                                    placeholder="e.g. Include $50/mo Retainer"
                                  />
                                </div>
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-surface-400 mb-1">Description</label>
                                <textarea
                                  value={mod.description || ''}
                                  onChange={e => {
                                    const newMods = [...modules];
                                    newMods[index].description = e.target.value;
                                    setModules(newMods);
                                  }}
                                  className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 focus:border-primary-500 outline-none resize-none h-16 text-xs"
                                  placeholder="Brief description of the add-on..."
                                />
                              </div>
                              <div className="pt-2 border-t border-surface-800/60">
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={!!mod.hideOnQuote}
                                    onChange={e => {
                                      const newMods = [...modules];
                                      newMods[index].hideOnQuote = e.target.checked;
                                      setModules(newMods);
                                    }}
                                    className="w-4 h-4 text-purple-500 rounded border-surface-700 bg-surface-900 focus:ring-0"
                                  />
                                  <span className="text-xs text-surface-300">Hide this add-on from scope quote requests</span>
                                </label>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8 bg-surface-950/50 rounded-2xl border border-dashed border-surface-800">
                    <Palette className="w-8 h-8 text-surface-600 mx-auto mb-2 opacity-50" />
                    <p className="text-surface-400 text-sm font-semibold">No options or variants configured</p>
                    <p className="text-surface-500 text-xs mt-1 max-w-sm mx-auto">
                      Use the buttons above to add apparel color swatches, sizes, or custom add-ons to this product.
                    </p>
                  </div>
                )}
              </div>

              {/* Storefront Assignment / Visibility */}
              <div className="mt-6 pt-6 border-t border-surface-800 space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-surface-100 flex items-center gap-2">
                    <Store className="w-5 h-5 text-purple-400" />
                    Storefront Visibility
                  </h3>
                  <p className="text-sm text-surface-400">Choose which storefront pages display this item.</p>
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-3 p-3 bg-surface-950 rounded-xl border border-surface-800 cursor-pointer hover:border-surface-700 transition-colors">
                    <input
                      type="checkbox"
                      checked={storeIds.includes('default')}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setStoreIds([...storeIds, 'default']);
                        } else {
                          setStoreIds(storeIds.filter(id => id !== 'default'));
                        }
                      }}
                      className="w-4 h-4 text-primary-500 rounded border-surface-700 bg-surface-900 focus:ring-0"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-emerald-400" />
                        <span className="text-surface-100 font-medium text-sm">Main Public Storefront</span>
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">Public</span>
                      </div>
                      <span className="text-surface-500 text-xs">Standard store page at /store</span>
                    </div>
                  </label>

                  {storePages.map((page) => {
                    const isSelected = storeIds.includes(page.id) || storeIds.includes(page.slug);
                    return (
                      <label key={page.id} className="flex items-center gap-3 p-3 bg-surface-950 rounded-xl border border-surface-800 cursor-pointer hover:border-surface-700 transition-colors">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setStoreIds([...storeIds.filter(id => id !== page.id && id !== page.slug), page.slug]);
                            } else {
                              setStoreIds(storeIds.filter(id => id !== page.id && id !== page.slug));
                            }
                          }}
                          className="w-4 h-4 text-primary-500 rounded border-surface-700 bg-surface-900 focus:ring-0"
                        />
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            {page.visibility === 'hidden' ? (
                              <EyeOff className="w-4 h-4 text-purple-400" />
                            ) : (
                              <Globe className="w-4 h-4 text-sky-400" />
                            )}
                            <span className="text-surface-100 font-medium text-sm">{page.name}</span>
                            <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${page.visibility === 'hidden' ? 'bg-purple-500/20 text-purple-300' : 'bg-sky-500/20 text-sky-300'}`}>
                              {page.visibility === 'hidden' ? 'Hidden / Unlisted' : 'Public'}
                            </span>
                          </div>
                          <span className="text-surface-500 text-xs">Path: /store/{page.slug}</span>
                        </div>
                      </label>
                    );
                  })}

                  {storePages.length === 0 && (
                    <div className="p-3 bg-surface-950/40 rounded-xl border border-dashed border-surface-800 text-xs text-surface-400 flex items-center justify-between">
                      <span>No custom store pages created yet.</span>
                      <button
                        type="button"
                        onClick={() => setIsStorePagesModalOpen(true)}
                        className="text-purple-400 hover:text-purple-300 font-medium underline"
                      >
                        Create One
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Loyalty Program Configuration */}
              <div className="mt-6 pt-6 border-t border-surface-800 space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-surface-100 flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-400" />
                    Customer Loyalty Points
                  </h3>
                  <p className="text-sm text-surface-400">Configure how this product interacts with your customer loyalty program.</p>
                </div>

                <div className="space-y-3">
                  <label className="flex items-start gap-3 p-3.5 bg-surface-950 rounded-xl border border-surface-800 cursor-pointer hover:border-surface-700 transition-colors">
                    <input
                      type="checkbox"
                      checked={loyaltyEligible}
                      onChange={(e) => setLoyaltyEligible(e.target.checked)}
                      className="w-4 h-4 mt-0.5 text-amber-500 rounded border-surface-700 bg-surface-900 focus:ring-0"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-surface-100 font-medium text-sm">Eligible for Loyalty Points</span>
                        <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${loyaltyEligible ? 'bg-amber-500/20 text-amber-300' : 'bg-surface-800 text-surface-400'}`}>
                          {loyaltyEligible ? 'Earns Points' : 'Excluded'}
                        </span>
                      </div>
                      <span className="text-surface-500 text-xs">
                        {loyaltyEligible 
                          ? 'Customers earn loyalty points when purchasing this item (in cash, online, or in-person).'
                          : 'Excluded from points (e.g. gift cards, lottery, clearance, or fees). Purchasing this item awards 0 points.'}
                      </span>
                    </div>
                  </label>

                  {loyaltyEligible && (
                    <>
                      <div className="p-3.5 bg-surface-950/60 rounded-xl border border-surface-800 space-y-1.5">
                        <label className="block text-xs font-semibold text-surface-300">
                          Custom Bonus Points per Unit (Optional)
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="Leave blank for standard rate (1 pt per $1)"
                          value={loyaltyPoints}
                          onChange={(e) => setLoyaltyPoints(e.target.value)}
                          className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 text-xs focus:outline-none focus:border-amber-500"
                        />
                        <p className="text-[11px] text-surface-500">
                          If set, awards this exact point amount per item sold regardless of price. Leave blank to calculate automatically from the order price.
                        </p>
                      </div>

                      <div className="p-3.5 bg-surface-950/60 rounded-xl border border-surface-800 space-y-1.5">
                        <label className="block text-xs font-semibold text-surface-300 flex items-center justify-between">
                          <span>Points Price / Redemption Cost (Optional)</span>
                          <span className="text-[10px] text-amber-400 font-mono">Pay with Points</span>
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 500 (Points required to purchase or redeem this item)"
                          value={pointsPrice}
                          onChange={(e) => setPointsPrice(e.target.value)}
                          className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 text-xs focus:outline-none focus:border-amber-500"
                        />
                        <p className="text-[11px] text-surface-500">
                          If set, customers can redeem this exact number of points to pay for this item in Store or POS. Leave blank to use dollar total conversion.
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Promo Code & Discount Eligibility */}
              <div className="mt-6 pt-6 border-t border-surface-800 space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-surface-100 flex items-center gap-2">
                    <Tag className="w-5 h-5 text-emerald-400" />
                    Promo Codes & Discount Eligibility
                  </h3>
                  <p className="text-sm text-surface-400">Configure which promo and discount codes can work for this item.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setDiscountEligibility('all')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      discountEligibility === 'all'
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300 ring-1 ring-emerald-500/30'
                        : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                    }`}
                  >
                    <div className="font-semibold text-sm flex items-center justify-between mb-1">
                      <span>All Promo Codes</span>
                      {discountEligibility === 'all' && <Check className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-xs text-surface-500">Any active promo code can discount this item.</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDiscountEligibility('specific')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      discountEligibility === 'specific'
                        ? 'bg-purple-500/10 border-purple-500/40 text-purple-300 ring-1 ring-purple-500/30'
                        : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                    }`}
                  >
                    <div className="font-semibold text-sm flex items-center justify-between mb-1">
                      <span>Specific Codes Only</span>
                      {discountEligibility === 'specific' && <Check className="w-4 h-4 text-purple-400" />}
                    </div>
                    <p className="text-xs text-surface-500">Only selected promo codes will work for this item.</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDiscountEligibility('none')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      discountEligibility === 'none'
                        ? 'bg-rose-500/10 border-rose-500/40 text-rose-300 ring-1 ring-rose-500/30'
                        : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                    }`}
                  >
                    <div className="font-semibold text-sm flex items-center justify-between mb-1">
                      <span>No Discounts</span>
                      {discountEligibility === 'none' && <Check className="w-4 h-4 text-rose-400" />}
                    </div>
                    <p className="text-xs text-surface-500">Excluded from all promo codes & coupons.</p>
                  </button>
                </div>

                {discountEligibility === 'specific' && (
                  <div className="p-4 bg-surface-950 rounded-xl border border-surface-800 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-surface-300 mb-2">
                        Active Promo Codes in System (Select all that apply)
                      </label>
                      {availableDiscountCodes.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {availableDiscountCodes.map((c) => {
                            const isAllowed = allowedDiscountCodes.includes(c);
                            return (
                              <button
                                key={c}
                                type="button"
                                onClick={() => {
                                  if (isAllowed) {
                                    setAllowedDiscountCodes(allowedDiscountCodes.filter(x => x !== c));
                                  } else {
                                    setAllowedDiscountCodes([...allowedDiscountCodes, c]);
                                  }
                                }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition-all ${
                                  isAllowed
                                    ? 'bg-purple-500 text-white shadow-md shadow-purple-500/20'
                                    : 'bg-surface-900 text-surface-400 border border-surface-700 hover:text-surface-200'
                                }`}
                              >
                                {isAllowed && <Check className="w-3.5 h-3.5" />}
                                {c}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-surface-500">No active discount codes found in system yet.</p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-surface-800/80">
                      <label className="block text-xs font-semibold text-surface-300 mb-1.5">
                        Add Custom or Partner Promo Code
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="e.g. VIP25, SUMMER50"
                          value={manualDiscountCodeInput}
                          onChange={(e) => setManualDiscountCodeInput(e.target.value.toUpperCase())}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const codeToAdd = manualDiscountCodeInput.trim().toUpperCase();
                              if (codeToAdd && !allowedDiscountCodes.includes(codeToAdd)) {
                                setAllowedDiscountCodes([...allowedDiscountCodes, codeToAdd]);
                                setManualDiscountCodeInput('');
                              }
                            }
                          }}
                          className="flex-1 bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 text-xs font-mono focus:outline-none focus:border-purple-500"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const codeToAdd = manualDiscountCodeInput.trim().toUpperCase();
                            if (codeToAdd && !allowedDiscountCodes.includes(codeToAdd)) {
                              setAllowedDiscountCodes([...allowedDiscountCodes, codeToAdd]);
                              setManualDiscountCodeInput('');
                            }
                          }}
                          disabled={!manualDiscountCodeInput.trim()}
                          className="px-3 py-2 bg-purple-500 hover:bg-purple-400 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition-colors"
                        >
                          Add Code
                        </button>
                      </div>
                    </div>

                    {allowedDiscountCodes.length > 0 && (
                      <div className="pt-2">
                        <span className="text-[11px] text-surface-400 block mb-1.5 font-medium">
                          Active Allowed Codes for this Item ({allowedDiscountCodes.length}):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {allowedDiscountCodes.map(code => (
                            <span
                              key={code}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-mono font-bold"
                            >
                              {code}
                              <button
                                type="button"
                                onClick={() => setAllowedDiscountCodes(allowedDiscountCodes.filter(c => c !== code))}
                                className="text-purple-400 hover:text-white ml-0.5"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-6">
                <button type="submit" className="w-full bg-primary-500 hover:bg-primary-400 text-surface-900 font-bold py-3 rounded-xl transition-colors shadow-lg shadow-primary-500/20">
                  {editingProduct ? 'Save Changes' : 'Add to Inventory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Camera Scanner Modal */}
      {isScannerOpen && (
        <BarcodeScanner 
          onScan={(barcode) => {
            if (scannerTarget === 'sku') {
              setSku(barcode);
            } else {
              setSearchQuery(barcode);
            }
            setIsScannerOpen(false);
          }}
          onClose={() => setIsScannerOpen(false)}
        />
      )}
      {/* Category Management Modal */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[110]">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex justify-between items-center mb-5 shrink-0">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-primary-400" />
                <h2 className="text-xl font-bold text-surface-100">Manage Categories</h2>
              </div>
              <button 
                onClick={() => {
                  setIsCategoryModalOpen(false);
                  setEditingCategoryId(null);
                }} 
                className="text-surface-500 hover:text-surface-200 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Add New Category Input */}
            <form onSubmit={handleCreateCategory} className="mb-6 shrink-0 flex gap-2">
              <input
                type="text"
                placeholder="New category name..."
                value={newCategoryName}
                onChange={e => setNewCategoryName(e.target.value)}
                className="flex-1 bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-primary-500"
              />
              <button
                type="submit"
                disabled={!newCategoryName.trim() || isSavingCategory}
                className="bg-primary-500 hover:bg-primary-400 disabled:opacity-50 text-surface-950 font-bold px-4 py-2.5 rounded-xl text-sm transition-colors flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </form>

            {/* Existing Categories List */}
            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-1">
              <h3 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-2">Existing Categories</h3>
              
              {/* Default General Category */}
              <div className="flex items-center justify-between p-3 bg-surface-950/60 border border-surface-800 rounded-xl">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-surface-200">General</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-surface-800 text-surface-400">Default</span>
                </div>
                <span className="text-xs text-surface-500">
                  {products.filter(p => !p.category || p.category === 'General').length} items
                </span>
              </div>

              {categories.map((cat, idx) => {
                const count = products.filter(p => p.category === cat.name).length;
                const isEditing = editingCategoryId === cat.id;
                const isVisible = cat.isVisible !== false;

                return (
                  <div key={cat.id} className={`flex items-center justify-between p-3 bg-surface-950/60 border rounded-xl transition-colors ${isVisible ? 'border-surface-800 hover:border-surface-700' : 'border-surface-800/50 opacity-60'}`}>
                    {isEditing ? (
                      <div className="flex items-center gap-2 flex-1 mr-2">
                        <input
                          type="text"
                          value={editingCategoryName}
                          onChange={e => setEditingCategoryName(e.target.value)}
                          className="flex-1 bg-surface-900 border border-primary-500 rounded-lg px-3 py-1.5 text-sm text-surface-100 focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleUpdateCategory(cat.id, cat.name)}
                          disabled={isSavingCategory}
                          className="p-1.5 bg-primary-500 text-surface-950 rounded-lg hover:bg-primary-400"
                          title="Save"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCategoryId(null)}
                          className="p-1.5 bg-surface-800 text-surface-400 rounded-lg hover:text-surface-200"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2.5 min-w-0">
                          {/* Order Index Badge */}
                          <span className="text-[11px] font-mono text-surface-400 bg-surface-900 px-2 py-0.5 rounded border border-surface-800 shrink-0">
                            #{idx + 1}
                          </span>
                          <span className="font-semibold text-sm text-surface-200 truncate">{cat.name}</span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-surface-800/80 text-surface-400 shrink-0">
                            {count} {count === 1 ? 'item' : 'items'}
                          </span>
                          {!isVisible && (
                            <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-surface-800 text-surface-400 shrink-0">
                              Hidden
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0 ml-2">
                          {/* Move Up */}
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveCategory(idx, 'up')}
                            className="p-1.5 text-surface-400 hover:text-surface-100 hover:bg-surface-800 rounded-lg transition-colors disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                            title="Move Category Up in Store Display Order"
                          >
                            <ChevronUp className="w-4 h-4" />
                          </button>
                          {/* Move Down */}
                          <button
                            type="button"
                            disabled={idx === categories.length - 1}
                            onClick={() => handleMoveCategory(idx, 'down')}
                            className="p-1.5 text-surface-400 hover:text-surface-100 hover:bg-surface-800 rounded-lg transition-colors disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                            title="Move Category Down in Store Display Order"
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                          {/* Visibility Toggle */}
                          <button
                            type="button"
                            onClick={() => handleToggleCategoryVisibility(cat)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${isVisible ? 'text-surface-400 hover:text-surface-200 hover:bg-surface-800' : 'text-amber-400 bg-amber-500/10'}`}
                            title={isVisible ? "Hide Category from Store/POS" : "Show Category in Store/POS"}
                          >
                            {isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                          </button>
                          {/* Rename */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCategoryId(cat.id);
                              setEditingCategoryName(cat.name);
                            }}
                            className="p-1.5 text-surface-400 hover:text-surface-100 hover:bg-surface-800 rounded-lg transition-colors cursor-pointer"
                            title="Rename Category"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat)}
                            className="p-1.5 text-surface-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                            title="Delete Category"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-5 pt-4 border-t border-surface-800 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsCategoryModalOpen(false);
                  setEditingCategoryId(null);
                }}
                className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-sm font-semibold transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Storefront / Store Pages Management Modal */}
      {isStorePagesModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[110]">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 w-full max-w-2xl shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center mb-5 shrink-0">
              <div className="flex items-center gap-2">
                <Store className="w-5 h-5 text-purple-400" />
                <h2 className="text-xl font-bold text-surface-100">Manage Store Pages</h2>
              </div>
              <button
                onClick={() => {
                  setIsStorePagesModalOpen(false);
                  setEditingStorePage(null);
                  setStorePageName('');
                  setStorePageSlug('');
                  setStorePageHeadline('');
                  setStorePageDescription('');
                  setStorePageVisibility('hidden');
                }}
                className="text-surface-400 hover:text-surface-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-surface-400 mb-4 shrink-0">
              Create public or hidden/unlisted storefronts. Hidden stores will not be indexed by search engines or listed on public navigations, and can only be accessed with the direct link.
            </p>

            {/* Form to Add / Edit Store Page */}
            <form onSubmit={handleSaveStorePage} className="p-4 bg-surface-950/70 border border-surface-800 rounded-xl space-y-3 mb-5 shrink-0">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-surface-200">
                  {editingStorePage ? 'Edit Store Page' : 'Create New Store Page'}
                </h3>
                {editingStorePage && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingStorePage(null);
                      setStorePageName('');
                      setStorePageSlug('');
                      setStorePageHeadline('');
                      setStorePageDescription('');
                      setStorePageVisibility('hidden');
                    }}
                    className="text-xs text-surface-400 hover:text-surface-200"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-surface-400 mb-1">Page / Catalog Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. VIP Client Portal, Wholesale, Holiday Special"
                    value={storePageName}
                    onChange={(e) => {
                      setStorePageName(e.target.value);
                      if (!editingStorePage) {
                        setStorePageSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-'));
                      }
                    }}
                    className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-100 focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-surface-400 mb-1">URL Slug *</label>
                  <div className="flex items-center bg-surface-900 border border-surface-700 rounded-lg overflow-hidden focus-within:border-purple-500">
                    <span className="text-xs text-surface-500 pl-3 pr-1 select-none font-mono">/store/</span>
                    <input
                      type="text"
                      required
                      placeholder="vip-portal"
                      value={storePageSlug}
                      onChange={(e) => setStorePageSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, '-'))}
                      className="w-full bg-transparent px-2 py-2 text-sm text-surface-100 font-mono focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-surface-400 mb-1">Visibility Mode</label>
                  <select
                    value={storePageVisibility}
                    onChange={(e) => setStorePageVisibility(e.target.value as 'public' | 'hidden')}
                    className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-100 focus:outline-none focus:border-purple-500"
                  >
                    <option value="hidden">Hidden / Unlisted (Direct Link Only, Noindex)</option>
                    <option value="public">Public (Regular Storefront)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-surface-400 mb-1">Store Headline (Optional)</label>
                  <input
                    type="text"
                    placeholder="Exclusive Member Collection"
                    value={storePageHeadline}
                    onChange={(e) => setStorePageHeadline(e.target.value)}
                    className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-100 focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-surface-400 mb-1">Description / Banner Notice (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="Welcome! Access to this collection is restricted to invited clients..."
                  value={storePageDescription}
                  onChange={(e) => setStorePageDescription(e.target.value)}
                  className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-100 focus:outline-none focus:border-purple-500 resize-none"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isSavingStorePage || !storePageName.trim()}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2"
                >
                  {isSavingStorePage ? (
                    'Saving...'
                  ) : editingStorePage ? (
                    'Update Store Page'
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      Create Store Page
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Existing Store Pages List */}
            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-1">
              <h3 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-2">Existing Store Pages</h3>

              {/* Main Store reference */}
              <div className="flex items-center justify-between p-3 bg-surface-950/60 border border-surface-800 rounded-xl">
                <div className="min-w-0 pr-3">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="font-semibold text-sm text-surface-200">Main Public Storefront</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 uppercase">Public</span>
                  </div>
                  <p className="text-xs text-surface-500 font-mono mt-0.5">/store</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href="/store"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 text-surface-400 hover:text-surface-100 hover:bg-surface-800 rounded-lg transition-colors flex items-center gap-1 text-xs"
                    title="Open Store"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>

              {storePages.map((page) => {
                const count = products.filter(p => p.storeIds && (p.storeIds.includes(page.id) || p.storeIds.includes(page.slug))).length;
                const isCopied = copiedStoreLinkId === page.id;

                return (
                  <div key={page.id} className="flex items-center justify-between p-3 bg-surface-950/60 border border-surface-800 rounded-xl hover:border-surface-700 transition-colors">
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center gap-2">
                        {page.visibility === 'hidden' ? (
                          <EyeOff className="w-4 h-4 text-purple-400 shrink-0" />
                        ) : (
                          <Globe className="w-4 h-4 text-sky-400 shrink-0" />
                        )}
                        <span className="font-semibold text-sm text-surface-200 truncate">{page.name}</span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                          page.visibility === 'hidden'
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                            : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                        }`}>
                          {page.visibility === 'hidden' ? 'Hidden / Unlisted' : 'Public'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-purple-400 font-mono">/store/{page.slug}</span>
                        <span className="text-surface-600">•</span>
                        <span className="text-xs text-surface-400">{count} product{count === 1 ? '' : 's'} assigned</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyStoreLink(page)}
                        className={`p-2 rounded-lg transition-colors flex items-center gap-1 text-xs font-medium ${
                          isCopied ? 'bg-emerald-500/20 text-emerald-300' : 'text-surface-400 hover:text-surface-100 hover:bg-surface-800'
                        }`}
                        title="Copy direct storefront link"
                      >
                        {isCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        <span className="hidden sm:inline">{isCopied ? 'Copied!' : 'Copy Link'}</span>
                      </button>

                      <a
                        href={`/store/${page.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 text-surface-400 hover:text-surface-100 hover:bg-surface-800 rounded-lg transition-colors"
                        title="Open Storefront in New Tab"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingStorePage(page);
                          setStorePageName(page.name);
                          setStorePageSlug(page.slug);
                          setStorePageHeadline(page.headline || '');
                          setStorePageDescription(page.description || '');
                          setStorePageVisibility(page.visibility || 'hidden');
                        }}
                        className="p-2 text-surface-400 hover:text-surface-100 hover:bg-surface-800 rounded-lg transition-colors"
                        title="Edit Page Info"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteStorePage(page)}
                        className="p-2 text-surface-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                        title="Delete Store Page"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {storePages.length === 0 && (
                <div className="text-center py-6 text-surface-500 text-xs">
                  No custom store pages created yet. Use the form above to add an unlisted or public storefront.
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-surface-800 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsStorePagesModalOpen(false);
                  setEditingStorePage(null);
                }}
                className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-sm font-semibold transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
