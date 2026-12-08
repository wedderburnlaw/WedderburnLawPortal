import React, { useState, useEffect, useRef } from 'react';
import { Image as ImageIcon, FileText, Zap, Link as LinkIcon, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { Product } from '../../types';

interface StoreProductCardProps {
  key?: React.Key;
  product: Product;
  formatImageUrl: (url?: string) => string;
  isClickable: boolean;
  onProductClick: (product: Product) => void;
  isSubscriptionToggled: boolean;
  onToggleSubscription: (productId: string, toggled: boolean) => void;
  onPurchaseClick: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow?: (product: Product) => void;
  onCopyDirectLink?: (product: Product) => void;
  onRequestQuote: (product: Product) => void;
}

export function StoreProductCard({
  product,
  formatImageUrl,
  isClickable,
  onProductClick,
  isSubscriptionToggled,
  onToggleSubscription,
  onPurchaseClick,
  onAddToCart,
  onBuyNow,
  onCopyDirectLink,
  onRequestQuote,
}: StoreProductCardProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [selectedColorChoiceId, setSelectedColorChoiceId] = useState<string | null>(null);

  const galleryImages = Array.isArray(product.images) && product.images.length > 0
    ? product.images
    : (product.imageUrl ? [product.imageUrl] : []);
  const hasMultipleImages = galleryImages.length > 1;
  const activeImage = galleryImages[currentImageIndex] || product.imageUrl || '';

  // Extract color choices if product has apparel color variants
  const colorOption = (product.modules || []).find((m: any) => 
    m.type === 'color' || (Array.isArray(m.choices) && m.choices.some((c: any) => !!c.colorCode))
  );
  const colorChoices = colorOption?.choices || [];

  // Auto-cycling timer: runs if product.autoCycleImages is enabled OR when the card is hovered on desktop/mobile
  useEffect(() => {
    if (!hasMultipleImages) return;

    const shouldCycle = product.autoCycleImages || isHovered;
    if (!shouldCycle) return;

    // Use shorter interval on hover preview (1.6s) or configured cycle speed (default 3s)
    const intervalMs = isHovered && !product.autoCycleImages 
      ? 1600 
      : ((product.cycleInterval || 3) * 1000);

    const timer = setInterval(() => {
      setCurrentImageIndex(prev => (prev < galleryImages.length - 1 ? prev + 1 : 0));
    }, intervalMs);

    return () => clearInterval(timer);
  }, [hasMultipleImages, product.autoCycleImages, product.cycleInterval, isHovered, galleryImages.length]);

  const handleSelectColorSwatch = (e: React.MouseEvent, choice: any) => {
    e.stopPropagation();
    setSelectedColorChoiceId(choice.id);

    // Switch card image if color has a linked photo
    if (typeof choice.imageIndex === 'number' && galleryImages[choice.imageIndex]) {
      setCurrentImageIndex(choice.imageIndex);
    } else if (choice.imageUrl) {
      const foundIdx = galleryImages.findIndex(img => img === choice.imageUrl);
      if (foundIdx !== -1) {
        setCurrentImageIndex(foundIdx);
      }
    }
  };

  const handleCopyLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onCopyDirectLink) {
      onCopyDirectLink(product);
    } else {
      const buyUrl = `${window.location.origin}/store?buy=${encodeURIComponent(product.id)}`;
      navigator.clipboard.writeText(buyUrl);
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };
  return (
    <div 
      className="bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden group hover:border-primary-500/50 transition-all flex flex-col hover:-translate-y-1 hover:shadow-2xl hover:shadow-primary-500/10"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div 
        className="aspect-square relative bg-surface-800 overflow-hidden cursor-pointer"
        onClick={() => onProductClick(product)}
      >
        {activeImage ? (
          <img 
            src={formatImageUrl(activeImage)} 
            alt={product.name} 
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-surface-500">
            <ImageIcon className="w-12 h-12 mb-3 opacity-50" />
            <span className="text-sm font-semibold opacity-50">No Image</span>
          </div>
        )}

        {/* Slideshow Arrows & Indicator (if multiple images) */}
        {hasMultipleImages && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setCurrentImageIndex(prev => (prev > 0 ? prev - 1 : galleryImages.length - 1));
              }}
              className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-surface-950/80 hover:bg-surface-900 text-surface-200 hover:text-white backdrop-blur-md border border-surface-700/60 shadow-lg transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 z-10 hover:scale-110 active:scale-95"
              aria-label="Previous image"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setCurrentImageIndex(prev => (prev < galleryImages.length - 1 ? prev + 1 : 0));
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-surface-950/80 hover:bg-surface-900 text-surface-200 hover:text-white backdrop-blur-md border border-surface-700/60 shadow-lg transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 z-10 hover:scale-110 active:scale-95"
              aria-label="Next image"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Slideshow Dots Indicator */}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10 bg-surface-950/70 backdrop-blur-md px-2.5 py-1 rounded-full border border-surface-700/50 pointer-events-auto">
              {galleryImages.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentImageIndex(idx);
                  }}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    idx === currentImageIndex 
                      ? 'w-4 bg-primary-400' 
                      : 'w-2 bg-surface-400/60 hover:bg-surface-300'
                  }`}
                  aria-label={`Go to slide ${idx + 1}`}
                />
              ))}
            </div>
          </>
        )}
        
        {/* Copy Direct Link Button */}
        <button
          type="button"
          onClick={handleCopyLink}
          title={copiedLink ? "Direct buy link copied!" : "Copy direct buy link"}
          className="absolute top-4 left-4 z-10 p-2 rounded-full bg-surface-900/90 hover:bg-surface-800 text-surface-300 hover:text-primary-400 backdrop-blur-md border border-surface-700 shadow-lg transition-all flex items-center gap-1"
        >
          {copiedLink ? (
            <>
              <Check className="w-4 h-4 text-emerald-400" />
              <span className="text-[10px] font-bold text-emerald-400 pr-1">Copied!</span>
            </>
          ) : (
            <LinkIcon className="w-4 h-4" />
          )}
        </button>

        {/* Price Tag & Loyalty Points Badge */}
        <div className="absolute top-4 right-4 flex flex-col items-end gap-1">
          <div className="bg-surface-900/90 backdrop-blur-md border border-surface-700 rounded-full px-4 py-1.5 shadow-lg">
            <p className="text-sm font-bold text-surface-50 flex items-center gap-1.5">
              {product.quoteOnly ? (
                product.showPriceOnQuote ? (
                  <>
                    <span className="text-[10px] uppercase font-semibold text-amber-400 tracking-wider">From</span>
                    <span>${(product.price || 0).toFixed(2)}</span>
                  </>
                ) : (
                  <span className="text-xs font-semibold text-amber-400">Quote on Request</span>
                )
              ) : (
                <span>${(product.price || 0).toFixed(2)}</span>
              )}
            </p>
          </div>
          {typeof product.pointsPrice === 'number' && product.pointsPrice > 0 && (
            <div className="bg-amber-500/20 backdrop-blur-md border border-amber-500/40 rounded-full px-2.5 py-0.5 shadow-lg text-[10px] font-bold text-amber-300 flex items-center gap-1">
              <span>⭐ {product.pointsPrice.toLocaleString()} pts</span>
            </div>
          )}
        </div>
      </div>
      
      <div className="p-6 flex-1 flex flex-col">
        <div className="mb-4">
          <span className="text-xs font-bold text-primary-500 uppercase tracking-wider mb-1 block">
            {product.category}
          </span>
          <h3 
            onClick={() => onProductClick(product)}
            className="text-lg font-bold text-surface-50 line-clamp-2 mb-1 cursor-pointer hover:text-primary-400 transition-colors"
          >
            {product.name}
          </h3>

          {/* Clothing Color Swatches Preview on Card */}
          {colorChoices.length > 0 && (
            <div className="flex items-center gap-1.5 my-2 flex-wrap" onClick={e => e.stopPropagation()}>
              {colorChoices.map((choice: any, idx: number) => {
                const isSelected = selectedColorChoiceId === choice.id || (!selectedColorChoiceId && idx === 0);
                return (
                  <button
                    key={choice.id || idx}
                    type="button"
                    onClick={(e) => handleSelectColorSwatch(e, choice)}
                    className={`relative w-4 h-4 rounded-full border transition-all ${
                      isSelected 
                        ? 'ring-2 ring-primary-500 ring-offset-2 ring-offset-surface-900 border-white scale-110 shadow-md' 
                        : 'border-surface-600 hover:scale-110 opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: choice.colorCode || '#111827' }}
                    title={`${choice.label}${choice.priceAdjustment ? ` (+$${choice.priceAdjustment.toFixed(2)})` : ''}`}
                  />
                );
              })}
              <span className="text-[10px] text-surface-400 font-medium ml-1">
                {colorChoices.length} {colorChoices.length === 1 ? 'color' : 'colors'}
              </span>
            </div>
          )}

          {product.description && (
            <p className="text-xs text-surface-400 line-clamp-2 mb-2 leading-relaxed">
              {product.description}
            </p>
          )}
          
          {product.subscriptionPaymentLink && (
            <div className="mt-4 p-3 bg-primary-500/10 border border-primary-500/20 rounded-xl">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSubscriptionToggled}
                  onChange={(e) => onToggleSubscription(product.id, e.target.checked)}
                  className="mt-1 w-4 h-4 rounded border-surface-700 bg-surface-900 text-primary-500 focus:ring-primary-500 cursor-pointer"
                />
                <span className="text-sm text-surface-300 font-medium">
                  {product.subscriptionText || 'Include Optional Subscription'}
                </span>
              </label>
            </div>
          )}
        </div>
        
        <div className="mt-auto pt-4 space-y-2">
          {(() => {
            const isInfiniteStock = !!product.unlimitedStock;
            const isOutOfStock = !isInfiniteStock && !product.allowOversell && (product.stock <= 0);

            return (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-medium ${isOutOfStock ? 'text-red-400' : 'text-surface-400'}`}>
                    {product.quoteOnly ? (
                      <span className="text-amber-400 font-semibold flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5" /> Quote Required
                      </span>
                    ) : isInfiniteStock ? (
                      <span className="text-emerald-400 font-semibold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> In Stock
                      </span>
                    ) : isOutOfStock ? (
                      'Out of Stock'
                    ) : (
                      `${product.stock > 0 ? product.stock : 'Unlimited'} Available`
                    )}
                  </span>
                  {product.allowQuote && !product.quoteOnly && (
                    <span className="text-primary-400 font-medium">Quotes available</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {product.quoteOnly ? (
                    <button 
                      onClick={() => onRequestQuote(product)}
                      className="flex-1 bg-amber-500 hover:bg-amber-400 text-surface-950 px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-md flex items-center justify-center gap-1.5"
                    >
                      <FileText className="w-4 h-4" />
                      {product.modules && product.modules.length > 0 && !product.hideAddonsOnQuote && product.modules.some((m: any) => !m.hideOnQuote)
                        ? 'Configure & Request Quote' 
                        : 'Request Quote'}
                    </button>
                  ) : (
                    <>
                      {product.stripePaymentLink || product.subscriptionPaymentLink ? (
                        <button 
                          onClick={() => onPurchaseClick(product)}
                          className="flex-1 bg-primary-600 hover:bg-primary-500 inline-block text-center text-white px-4 py-2 rounded-xl text-sm font-bold transition-colors"
                        >
                          Purchase
                        </button>
                      ) : (
                        <>
                          <button 
                            onClick={() => onAddToCart(product)}
                            disabled={isOutOfStock}
                            className="flex-1 bg-surface-800 hover:bg-surface-700 disabled:opacity-50 disabled:cursor-not-allowed text-surface-100 border border-surface-700 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors"
                          >
                            {product.modules && product.modules.length > 0 ? 'Customize' : 'Add to Cart'}
                          </button>
                          {onBuyNow && (
                            <button
                              onClick={() => onBuyNow(product)}
                              disabled={isOutOfStock}
                              className="px-3.5 py-2 bg-primary-500 hover:bg-primary-400 disabled:opacity-50 disabled:cursor-not-allowed text-surface-950 rounded-xl text-xs sm:text-sm font-black transition-all shadow-md shadow-primary-500/10 flex items-center justify-center gap-1 shrink-0"
                              title="Instant Buy & Checkout"
                            >
                              <Zap className="w-3.5 h-3.5 fill-current" />
                              <span>Buy Now</span>
                            </button>
                          )}
                        </>
                      )}

                      {product.allowQuote && (
                        <button
                          onClick={() => onRequestQuote(product)}
                          title="Request custom scope / quote for this item"
                          className="p-2 bg-surface-800 hover:bg-surface-700 text-amber-400 border border-surface-700 rounded-xl transition-colors"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
