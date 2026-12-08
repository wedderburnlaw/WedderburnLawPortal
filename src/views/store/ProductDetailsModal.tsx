import React, { useState, useEffect } from 'react';
import { X, Plus, Minus, ShoppingCart, Image as ImageIcon, FileText, Check, Zap, Link as LinkIcon, Sparkles, ChevronLeft, ChevronRight, Palette, Shirt } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Product } from '../../types';

interface ProductDetailsModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number, selectedOptions?: any[]) => void;
  onBuyNow?: (product: Product, quantity: number, selectedOptions?: any[]) => void;
  onCopyDirectLink?: (product: Product) => void;
  formatImageUrl: (url?: string) => string;
  isSubscriptionToggled?: boolean;
  onToggleSubscription?: (productId: string, toggled: boolean) => void;
  onPurchaseClick?: (product: Product) => void;
  onRequestQuote?: (product: Product) => void;
}

export function ProductDetailsModal({
  product,
  isOpen,
  onClose,
  onAddToCart,
  onBuyNow,
  onCopyDirectLink,
  formatImageUrl,
  isSubscriptionToggled = false,
  onToggleSubscription,
  onPurchaseClick,
  onRequestQuote,
}: ProductDetailsModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedChoices, setSelectedChoices] = useState<Record<string, string>>({});
  const [selectedAddons, setSelectedAddons] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (isOpen && product) {
      setQuantity(1);
      setAddedSuccess(false);
      setActiveImageIndex(0);

      // Initialize default choices for variants
      const initialChoices: Record<string, string> = {};
      const initialAddons: Record<string, boolean> = {};

      (product.modules || []).forEach(mod => {
        if (Array.isArray(mod.choices) && mod.choices.length > 0) {
          initialChoices[mod.id] = mod.choices[0].id;
        } else {
          initialAddons[mod.id] = false;
        }
      });

      setSelectedChoices(initialChoices);
      setSelectedAddons(initialAddons);
    }
  }, [isOpen, product]);

  const galleryImages = (product && Array.isArray(product.images) && product.images.length > 0)
    ? product.images
    : (product?.imageUrl ? [product.imageUrl] : []);
  const hasMultipleImages = galleryImages.length > 1;
  const activeImage = galleryImages[activeImageIndex] || product?.imageUrl || '';

  // Auto-slideshow interval (if enabled on product)
  useEffect(() => {
    if (!isOpen || !hasMultipleImages || !product?.autoCycleImages) return;

    const intervalMs = ((product?.cycleInterval || 3) * 1000);
    const timer = setInterval(() => {
      setActiveImageIndex(prev => (prev < galleryImages.length - 1 ? prev + 1 : 0));
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isOpen, hasMultipleImages, product?.autoCycleImages, product?.cycleInterval, galleryImages.length]);

  if (!isOpen || !product) return null;

  const isInfiniteStock = !!product.unlimitedStock;
  const maxStock = (!isInfiniteStock && !product.allowOversell && product.stock > 0) ? product.stock : 999;
  const isOutOfStock = !isInfiniteStock && !product.allowOversell && product.stock <= 0;

  const getSelectedOptionsData = () => {
    const chosenOptions: any[] = [];
    const variantSummaries: string[] = [];
    const selectedConfigurations: Record<string, string> = {};
    let selectedImageUrl: string | undefined = undefined;

    (product.modules || []).forEach(mod => {
      if (Array.isArray(mod.choices) && mod.choices.length > 0) {
        const choiceId = selectedChoices[mod.id];
        const choice = mod.choices.find(c => c.id === choiceId) || mod.choices[0];
        if (choice) {
          chosenOptions.push({
            id: `${mod.id}-${choice.id}`,
            name: `${mod.name}: ${choice.label}`,
            price: choice.priceAdjustment || 0,
            choiceId: choice.id,
            choiceLabel: choice.label,
            optionName: mod.name,
            colorCode: choice.colorCode,
            imageUrl: choice.imageUrl
          });
          variantSummaries.push(`${mod.name}: ${choice.label}`);
          selectedConfigurations[mod.name] = choice.label;

          if (choice.imageUrl) {
            selectedImageUrl = choice.imageUrl;
          } else if (typeof choice.imageIndex === 'number' && galleryImages[choice.imageIndex]) {
            selectedImageUrl = galleryImages[choice.imageIndex];
          }
        }
      } else if (selectedAddons[mod.id]) {
        chosenOptions.push(mod);
        variantSummaries.push(`+ ${mod.name}`);
      }
    });

    const optionsPrice = chosenOptions.reduce((sum, item) => sum + (item.price || 0), 0);

    return {
      chosenOptions,
      optionsPrice,
      selectedVariantsSummary: variantSummaries.join(' • '),
      selectedConfigurations,
      selectedImageUrl
    };
  };

  const { chosenOptions, optionsPrice, selectedVariantsSummary, selectedConfigurations, selectedImageUrl } = getSelectedOptionsData();
  const unitPrice = (product.price || 0) + optionsPrice;
  const totalPrice = unitPrice * quantity;

  const handleIncrement = () => {
    if (quantity < maxStock) {
      setQuantity(prev => prev + 1);
    }
  };

  const handleDecrement = () => {
    if (quantity > 1) {
      setQuantity(prev => prev - 1);
    }
  };

  const handleSelectChoice = (optionId: string, choice: any) => {
    setSelectedChoices(prev => ({
      ...prev,
      [optionId]: choice.id
    }));

    // Auto-switch product gallery photo if choice is linked to an image
    if (typeof choice.imageIndex === 'number' && galleryImages[choice.imageIndex]) {
      setActiveImageIndex(choice.imageIndex);
    } else if (choice.imageUrl) {
      const idx = galleryImages.findIndex(img => img === choice.imageUrl);
      if (idx !== -1) {
        setActiveImageIndex(idx);
      }
    }
  };

  const handleAdd = () => {
    if (isOutOfStock) return;
    const productWithVariant = {
      ...product,
      ...(selectedImageUrl ? { imageUrl: selectedImageUrl } : {}),
      selectedVariantsSummary,
      selectedConfigurations
    };
    onAddToCart(productWithVariant, quantity, chosenOptions);
    setAddedSuccess(true);
    setTimeout(() => {
      setAddedSuccess(false);
      onClose();
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-surface-950/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      <div className="min-h-full flex items-center justify-center p-4 sm:p-6">
        <div 
          className="relative bg-surface-900 border border-surface-800 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden transform transition-all my-8"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-10 p-2 bg-surface-950/70 hover:bg-surface-800 text-surface-400 hover:text-surface-100 rounded-full border border-surface-700/50 backdrop-blur-md transition-colors"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="grid grid-cols-1 md:grid-cols-2">
            {/* Product Image & Gallery */}
            <div className="flex flex-col bg-surface-950 border-b md:border-b-0 md:border-r border-surface-800">
              <div className="aspect-square relative flex items-center justify-center overflow-hidden">
                {activeImage ? (
                  <img
                    src={formatImageUrl(activeImage)}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-surface-500 p-8 text-center">
                    <ImageIcon className="w-16 h-16 mb-3 opacity-40" />
                    <span className="text-sm font-medium opacity-50">No preview image</span>
                  </div>
                )}

                {/* Slideshow Controls (if multiple images) */}
                {hasMultipleImages && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveImageIndex(prev => (prev > 0 ? prev - 1 : galleryImages.length - 1))}
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-surface-950/75 hover:bg-surface-900 text-surface-200 hover:text-white backdrop-blur-md border border-surface-700/60 shadow-lg transition-all z-10 hover:scale-110 active:scale-95"
                      aria-label="Previous image"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveImageIndex(prev => (prev < galleryImages.length - 1 ? prev + 1 : 0))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-surface-950/75 hover:bg-surface-900 text-surface-200 hover:text-white backdrop-blur-md border border-surface-700/60 shadow-lg transition-all z-10 hover:scale-110 active:scale-95"
                      aria-label="Next image"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    {/* Image Counter Badge */}
                    <div className="absolute top-4 left-4 z-10 flex items-center gap-1.5">
                      <div className="px-2.5 py-1 bg-surface-950/80 backdrop-blur-md border border-surface-700/60 rounded-full text-[11px] font-mono font-bold text-surface-200 shadow">
                        {activeImageIndex + 1} / {galleryImages.length}
                      </div>
                    </div>
                  </>
                )}

                {/* Price badge overlaid on image */}
                <div className="absolute bottom-4 left-4 bg-surface-900/90 backdrop-blur-md border border-surface-700 rounded-2xl px-4 py-2 shadow-xl">
                  <span className="text-xs text-surface-400 uppercase font-semibold tracking-wider block">
                    {product.quoteOnly && product.showPriceOnQuote ? 'Starting Price' : 'Price'}
                  </span>
                  <span className="text-xl font-black text-surface-50">
                    {product.quoteOnly ? (
                      product.showPriceOnQuote ? (
                        `$${(product.price || 0).toFixed(2)}`
                      ) : (
                        'Quote on Request'
                      )
                    ) : (
                      `$${(product.price || 0).toFixed(2)}`
                    )}
                  </span>
                </div>
              </div>

              {/* Filmstrip thumbnails if multiple images */}
              {hasMultipleImages && (
                <div className="p-3 bg-surface-950/90 border-t border-surface-800 flex items-center gap-2 overflow-x-auto custom-scrollbar">
                  {galleryImages.map((imgUrl, idx) => (
                    <button
                      key={`modal-thumb-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      className={`relative shrink-0 w-14 h-14 rounded-xl overflow-hidden border-2 transition-all ${
                        activeImageIndex === idx
                          ? 'border-primary-500 ring-2 ring-primary-500/40 opacity-100 scale-105'
                          : 'border-surface-700/60 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={formatImageUrl(imgUrl)}
                        alt={`Slide ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Product Info & Actions */}
            <div className="p-6 md:p-8 flex flex-col justify-between max-h-[80vh] overflow-y-auto custom-scrollbar">
              <div className="space-y-4">
                {/* Category & Stock */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="px-3 py-1 bg-primary-500/10 border border-primary-500/20 text-primary-400 rounded-full text-xs font-bold uppercase tracking-wider">
                    {product.category || 'General'}
                  </span>
                  
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    isOutOfStock 
                      ? 'bg-red-500/10 text-red-400 border border-red-500/20' 
                      : product.quoteOnly 
                      ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                      : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  }`}>
                    {product.quoteOnly 
                      ? 'Quote Required' 
                      : isInfiniteStock
                      ? 'In Stock'
                      : isOutOfStock 
                      ? 'Out of Stock' 
                      : product.stock > 0 
                      ? `${product.stock} in stock` 
                      : 'In Stock'}
                  </span>
                </div>

                {/* Title & Live Unit Price */}
                <div>
                  <h2 className="text-2xl font-black text-surface-50 leading-tight">
                    {product.name}
                  </h2>
                  {!product.quoteOnly && (
                    <div className="flex items-baseline gap-2 mt-1.5">
                      <span className="text-xl font-bold text-primary-400">
                        ${unitPrice.toFixed(2)}
                      </span>
                      {optionsPrice > 0 && (
                        <span className="text-xs text-surface-400 font-medium">
                          (Base ${(product.price || 0).toFixed(2)} + ${optionsPrice.toFixed(2)} options)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* SKU if available */}
                {product.sku && (
                  <p className="text-xs font-mono text-surface-500">
                    SKU: {product.sku}
                  </p>
                )}

                {/* Description */}
                <div className="pt-2 border-t border-surface-800/80">
                  <h4 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-2">Description</h4>
                  {product.description ? (
                    <div className="text-surface-300 text-sm leading-relaxed whitespace-pre-line max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                      {product.description}
                    </div>
                  ) : (
                    <p className="text-surface-500 text-sm italic">
                      No additional description provided for this item.
                    </p>
                  )}
                </div>

                {/* Configuration Options & Variants (Apparel Swatches & Sizes) */}
                {Array.isArray(product.modules) && product.modules.length > 0 && (
                  <div className="pt-4 border-t border-surface-800/80 space-y-4">
                    {product.modules.map((mod: any, mIdx: number) => {
                      const isColor = mod.type === 'color' || (Array.isArray(mod.choices) && mod.choices.some((c: any) => !!c.colorCode));
                      const isSize = mod.type === 'size';
                      const hasChoices = Array.isArray(mod.choices) && mod.choices.length > 0;

                      // COLOR VARIANT SECTION (Swatches)
                      if (isColor && hasChoices) {
                        const activeChoiceId = selectedChoices[mod.id] || mod.choices[0]?.id;
                        const activeChoice = mod.choices.find((c: any) => c.id === activeChoiceId) || mod.choices[0];

                        return (
                          <div key={mod.id || mIdx} className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-surface-300 uppercase tracking-wider flex items-center gap-1.5">
                                <Palette className="w-3.5 h-3.5 text-pink-400" />
                                {mod.name}: <span className="text-primary-400 normal-case font-extrabold">{activeChoice?.label || 'Select'}</span>
                              </span>
                              {activeChoice?.priceAdjustment ? (
                                <span className="text-xs text-primary-400 font-bold">
                                  +${activeChoice.priceAdjustment.toFixed(2)}
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-2.5 flex-wrap">
                              {mod.choices.map((choice: any) => {
                                const isSelected = activeChoiceId === choice.id;
                                const isWhite = choice.colorCode?.toLowerCase() === '#ffffff' || choice.colorCode?.toLowerCase() === '#fff' || choice.label?.toLowerCase().includes('white');

                                return (
                                  <button
                                    key={choice.id}
                                    type="button"
                                    onClick={() => handleSelectChoice(mod.id, choice)}
                                    className={`relative w-8 h-8 rounded-full border-2 transition-all flex items-center justify-center ${
                                      isSelected
                                        ? 'ring-2 ring-primary-500 ring-offset-2 ring-offset-surface-900 border-white scale-110 shadow-lg'
                                        : 'border-surface-700 hover:border-surface-500 hover:scale-105 opacity-80 hover:opacity-100'
                                    }`}
                                    style={{ backgroundColor: choice.colorCode || '#111827' }}
                                    title={`${choice.label}${choice.priceAdjustment ? ` (+$${choice.priceAdjustment.toFixed(2)})` : ''}`}
                                  >
                                    {isSelected && (
                                      <Check className={`w-3.5 h-3.5 stroke-[3] ${isWhite ? 'text-surface-950' : 'text-white'}`} />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }

                      // SIZE VARIANT SECTION (Apparel Pills)
                      if (isSize && hasChoices) {
                        const activeChoiceId = selectedChoices[mod.id] || mod.choices[0]?.id;
                        const activeChoice = mod.choices.find((c: any) => c.id === activeChoiceId) || mod.choices[0];

                        return (
                          <div key={mod.id || mIdx} className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-surface-300 uppercase tracking-wider flex items-center gap-1.5">
                                <Shirt className="w-3.5 h-3.5 text-blue-400" />
                                {mod.name}: <span className="text-primary-400 normal-case font-extrabold">{activeChoice?.label || 'Select'}</span>
                              </span>
                              {activeChoice?.priceAdjustment ? (
                                <span className="text-xs text-primary-400 font-bold">
                                  +${activeChoice.priceAdjustment.toFixed(2)}
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              {mod.choices.map((choice: any) => {
                                const isSelected = activeChoiceId === choice.id;

                                return (
                                  <button
                                    key={choice.id}
                                    type="button"
                                    onClick={() => handleSelectChoice(mod.id, choice)}
                                    className={`min-w-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1 ${
                                      isSelected
                                        ? 'bg-primary-500 text-surface-950 border-primary-400 shadow-md shadow-primary-500/20 scale-105'
                                        : 'bg-surface-950 text-surface-200 border-surface-700/80 hover:border-surface-600 hover:bg-surface-900'
                                    }`}
                                  >
                                    <span>{choice.label}</span>
                                    {choice.priceAdjustment > 0 && (
                                      <span className={`text-[10px] ${isSelected ? 'text-surface-900 font-extrabold' : 'text-primary-400'}`}>
                                        (+${choice.priceAdjustment.toFixed(2)})
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }

                      // GENERIC CHOICES (Dropdown / Pills)
                      if (hasChoices) {
                        const activeChoiceId = selectedChoices[mod.id] || mod.choices[0]?.id;
                        const activeChoice = mod.choices.find((c: any) => c.id === activeChoiceId) || mod.choices[0];

                        return (
                          <div key={mod.id || mIdx} className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-surface-300 uppercase tracking-wider">
                                {mod.name}: <span className="text-primary-400 normal-case font-extrabold">{activeChoice?.label}</span>
                              </span>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              {mod.choices.map((choice: any) => {
                                const isSelected = activeChoiceId === choice.id;

                                return (
                                  <button
                                    key={choice.id}
                                    type="button"
                                    onClick={() => handleSelectChoice(mod.id, choice)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                                      isSelected
                                        ? 'bg-primary-500 text-surface-950 border-primary-400 shadow-sm'
                                        : 'bg-surface-950 text-surface-300 border-surface-700 hover:border-surface-600'
                                    }`}
                                  >
                                    <span>{choice.label}</span>
                                    {choice.priceAdjustment > 0 && (
                                      <span className="ml-1 text-[10px] opacity-80">
                                        (+${choice.priceAdjustment.toFixed(2)})
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }

                      // CHECKBOX / ADD-ON CARD (for simple add-ons)
                      const isSelected = !!selectedAddons[mod.id];
                      return (
                        <div
                          key={mod.id || mIdx}
                          onClick={() => {
                            setSelectedAddons(prev => ({
                              ...prev,
                              [mod.id]: !prev[mod.id]
                            }));
                          }}
                          className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'bg-primary-500/10 border-primary-500 text-surface-100'
                              : 'bg-surface-950/80 border-surface-800 hover:border-surface-700 text-surface-300'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors ${
                              isSelected ? 'bg-primary-500 border-primary-500 text-surface-950' : 'border-surface-700 bg-surface-900'
                            }`}>
                              {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>
                            <div>
                              <p className={`text-sm font-semibold ${isSelected ? 'text-primary-300' : 'text-surface-200'}`}>
                                {mod.name}
                              </p>
                              {mod.description && (
                                <p className="text-xs text-surface-500 line-clamp-1">{mod.description}</p>
                              )}
                            </div>
                          </div>
                          <span className={`text-xs font-bold ${isSelected ? 'text-primary-400' : 'text-emerald-400'}`}>
                            {mod.price > 0 ? `+$${mod.price.toFixed(2)}` : 'Included'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Optional Subscription Toggle */}
                {product.subscriptionPaymentLink && onToggleSubscription && (
                  <div className="p-3 bg-primary-500/10 border border-primary-500/20 rounded-xl">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isSubscriptionToggled}
                        onChange={(e) => onToggleSubscription(product.id, e.target.checked)}
                        className="mt-1 w-4 h-4 rounded border-surface-700 bg-surface-900 text-primary-500 focus:ring-primary-500 cursor-pointer"
                      />
                      <span className="text-sm text-surface-300 font-medium">
                        {product.subscriptionText || 'Include Optional Recurring Service'}
                      </span>
                    </label>
                  </div>
                )}
              </div>

              {/* Bottom Actions */}
              <div className="pt-6 mt-6 border-t border-surface-800 space-y-4">
                {product.quoteOnly ? (
                  onRequestQuote && (
                    <div className="space-y-2">
                      <button
                        onClick={() => {
                          onClose();
                          onRequestQuote(product);
                        }}
                        className="w-full bg-amber-500 hover:bg-amber-400 text-surface-950 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2"
                      >
                        <FileText className="w-5 h-5" />
                        Request Quote
                      </button>
                      {product.showPriceOnQuote && (product.price || 0) > 0 && (
                        <p className="text-center text-xs text-surface-400">
                          Estimated starting base: <span className="font-semibold text-surface-200">${(product.price || 0).toFixed(2)}</span>
                        </p>
                      )}
                    </div>
                  )
                ) : (
                  <>
                    {/* Quantity Selector (only if not out of stock) */}
                    {!isOutOfStock && (
                      <div className="flex items-center justify-between bg-surface-950 border border-surface-800 rounded-2xl p-2 px-3">
                        <span className="text-sm font-medium text-surface-400">Quantity</span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={handleDecrement}
                            disabled={quantity <= 1}
                            className="w-8 h-8 rounded-xl bg-surface-800 hover:bg-surface-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-surface-200 transition-colors"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="text-base font-bold text-surface-100 min-w-[2rem] text-center">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={handleIncrement}
                            disabled={quantity >= maxStock}
                            className="w-8 h-8 rounded-xl bg-surface-800 hover:bg-surface-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-surface-200 transition-colors"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Member Perks Reasoning Callout */}
                    <div className="p-3.5 bg-primary-500/10 border border-primary-500/20 rounded-2xl flex items-start gap-3 text-xs">
                      <Sparkles className="w-4 h-4 text-primary-400 shrink-0 mt-0.5" />
                      <div className="text-surface-300">
                        <span className="font-bold text-primary-300">Member Perks:</span> Earn loyalty rewards, track live deliveries, and download tax invoices anytime.
                        <Link 
                          to="/portal/login?mode=register&returnTo=/store" 
                          onClick={onClose}
                          className="text-primary-400 font-bold ml-1.5 underline hover:text-primary-300 inline-block"
                        >
                          Join free →
                        </Link>
                      </div>
                    </div>

                    {/* Add to Cart & Buy Now buttons */}
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        type="button"
                        onClick={handleAdd}
                        disabled={isOutOfStock}
                        className={`flex-1 py-3.5 px-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg ${
                          addedSuccess
                            ? 'bg-emerald-600 text-white'
                            : isOutOfStock
                            ? 'bg-surface-800 text-surface-500 cursor-not-allowed'
                            : 'bg-surface-800 hover:bg-surface-700 text-surface-100 border border-surface-700'
                        }`}
                      >
                        {addedSuccess ? (
                          <>
                            <Check className="w-4 h-4" />
                            Added to Cart!
                          </>
                        ) : (
                          <>
                            <ShoppingCart className="w-4 h-4" />
                            {isOutOfStock ? 'Sold Out' : 'Add to Cart'}
                          </>
                        )}
                      </button>

                      {onBuyNow && !isOutOfStock && (
                        <button
                          type="button"
                          onClick={() => {
                            const productWithVariant = {
                              ...product,
                              ...(selectedImageUrl ? { imageUrl: selectedImageUrl } : {}),
                              selectedVariantsSummary,
                              selectedConfigurations
                            };
                            onBuyNow(productWithVariant, quantity, chosenOptions);
                            onClose();
                          }}
                          className="flex-1 py-3.5 px-4 rounded-2xl font-black bg-primary-500 hover:bg-primary-400 text-surface-950 shadow-lg shadow-primary-500/20 flex items-center justify-center gap-1.5 transition-all"
                        >
                          <Zap className="w-4 h-4 fill-current" />
                          Buy Now • ${totalPrice.toFixed(2)}
                        </button>
                      )}
                    </div>

                    {/* Copy Direct Purchase Link */}
                    <button
                      type="button"
                      onClick={() => {
                        if (onCopyDirectLink) {
                          onCopyDirectLink(product);
                        } else {
                          navigator.clipboard.writeText(`${window.location.origin}/store?buy=${encodeURIComponent(product.id)}`);
                        }
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2000);
                      }}
                      className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-surface-400 hover:text-surface-200 hover:bg-surface-800/80 transition-colors flex items-center justify-center gap-1.5"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400 font-bold">Direct Purchase Link Copied!</span>
                        </>
                      ) : (
                        <>
                          <LinkIcon className="w-3.5 h-3.5" />
                          <span>Copy Direct Purchase Link</span>
                        </>
                      )}
                    </button>

                    {/* Direct Buy / Stripe link option if available */}
                    {(product.stripePaymentLink || product.subscriptionPaymentLink) && onPurchaseClick && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onPurchaseClick(product);
                        }}
                        className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-primary-400 hover:text-primary-300 hover:bg-surface-800 transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Zap className="w-4 h-4" />
                        Direct Instant Purchase via Stripe
                      </button>
                    )}

                    {/* Allow Quote link if enabled */}
                    {product.allowQuote && onRequestQuote && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onRequestQuote(product);
                        }}
                        className="w-full text-center text-xs text-surface-400 hover:text-primary-400 underline transition-colors"
                      >
                        Or request a custom scope / quote for this item
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
