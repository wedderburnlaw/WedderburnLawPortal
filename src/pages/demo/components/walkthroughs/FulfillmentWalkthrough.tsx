import React, { useState } from 'react';
import { 
  Package, ScanLine, CheckCircle2, AlertTriangle, Printer, 
  ArrowLeft, RefreshCw, Barcode, ShieldCheck, ArrowRight, Check, Box
} from 'lucide-react';

interface FulfillmentWalkthroughProps {
  onClose?: () => void;
}

interface PackingItem {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  quantity: number;
  scanned: boolean;
  binLocation: string;
  stockRemaining: number;
}

export function FulfillmentWalkthrough({ onClose }: FulfillmentWalkthroughProps) {
  const [items, setItems] = useState<PackingItem[]>([
    { id: 'item-1', name: 'Heavyweight Studio Hoodie (Size L)', sku: 'APP-HD-01', barcode: '84012938101', quantity: 1, scanned: false, binLocation: 'Aisle 3 • Shelf B2', stockRemaining: 18 },
    { id: 'item-2', name: 'Double-Walled Steel Flask 32oz', sku: 'EQP-FLK-03', barcode: '84012938103', quantity: 1, scanned: false, binLocation: 'Aisle 1 • Shelf D4', stockRemaining: 3 },
    { id: 'item-3', name: 'Cold Brew Reserve Can (4-Pack)', sku: 'BEV-CB-04', barcode: '84012938104', quantity: 2, scanned: false, binLocation: 'Cold Room • Rack 1', stockRemaining: 45 },
  ]);

  const [laserActive, setLaserActive] = useState<string | null>(null);
  const [shippingLabelGenerated, setShippingLabelGenerated] = useState<boolean>(false);
  const [orderComplete, setOrderComplete] = useState<boolean>(false);

  const allScanned = items.every(i => i.scanned);

  const handleScanItem = (barcode: string) => {
    setLaserActive(barcode);
    setTimeout(() => {
      setItems(prev => prev.map(item => {
        if (item.barcode === barcode) {
          return { ...item, scanned: true, stockRemaining: Math.max(0, item.stockRemaining - item.quantity) };
        }
        return item;
      }));
      setLaserActive(null);
    }, 600);
  };

  const handleScanAll = () => {
    setItems(prev => prev.map(item => ({ ...item, scanned: true, stockRemaining: Math.max(0, item.stockRemaining - item.quantity) })));
  };

  const handleGenerateLabel = () => {
    setShippingLabelGenerated(true);
  };

  const handleCompleteOrder = () => {
    setOrderComplete(true);
  };

  const resetQueue = () => {
    setItems([
      { id: 'item-1', name: 'Heavyweight Studio Hoodie (Size L)', sku: 'APP-HD-01', barcode: '84012938101', quantity: 1, scanned: false, binLocation: 'Aisle 3 • Shelf B2', stockRemaining: 18 },
      { id: 'item-2', name: 'Double-Walled Steel Flask 32oz', sku: 'EQP-FLK-03', barcode: '84012938103', quantity: 1, scanned: false, binLocation: 'Aisle 1 • Shelf D4', stockRemaining: 3 },
      { id: 'item-3', name: 'Cold Brew Reserve Can (4-Pack)', sku: 'BEV-CB-04', barcode: '84012938104', quantity: 2, scanned: false, binLocation: 'Cold Room • Rack 1', stockRemaining: 45 },
    ]);
    setShippingLabelGenerated(false);
    setOrderComplete(false);
  };

  return (
    <div className="bg-surface-950 text-surface-100 min-h-screen flex flex-col font-sans select-none">
      
      {/* ── Top Header ── */}
      <header className="bg-surface-900 border-b border-surface-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30 shadow-md">
        <div className="flex items-center gap-4">
          {onClose && (
            <button 
              onClick={onClose}
              className="p-2 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <h1 className="text-lg font-black tracking-tight text-white">Warehouse Packing & Fulfillment Queue</h1>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-primary-500/10 text-primary-400 border border-primary-500/20 px-2 py-0.5 rounded-md">
                Inventory Module
              </span>
            </div>
            <p className="text-xs text-surface-400">Barcode Scanner Gun & Smartphone Camera Support • Auto-Decremented Inventory</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={resetQueue}
            className="flex items-center gap-1.5 text-xs font-semibold bg-surface-800 hover:bg-surface-700 text-surface-200 px-3 py-1.5 rounded-xl border border-surface-700 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reset Queue
          </button>
        </div>
      </header>

      {/* ── Main Workspace ── */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* LEFT COLUMN: Packing Order Checklist (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Order Header Card */}
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-mono font-bold text-primary-400">Order #PKG-9102</span>
                <h2 className="text-xl font-black text-white mt-0.5">Packing Slip for Marcus Vance</h2>
                <p className="text-xs text-surface-400">Shipping: 142 Elm St, East Orange, NJ • Service: USPS Priority Mail</p>
              </div>
              <div className="text-right">
                <span className={`text-xs font-bold px-3 py-1 rounded-full border ${
                  orderComplete ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                  allScanned ? 'bg-primary-500/10 text-primary-400 border-primary-500/20' :
                  'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                }`}>
                  {orderComplete ? '✓ Fulfilled & Dispatched' : allScanned ? 'Ready for Box Label' : 'In Packing'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-surface-800 text-xs">
              <span className="text-surface-400">Progress: <strong>{items.filter(i => i.scanned).length} of {items.length} SKUs Verified</strong></span>
              {!allScanned && (
                <button 
                  onClick={handleScanAll}
                  className="text-xs font-bold text-primary-400 hover:text-primary-300"
                >
                  Quick Scan All Items
                </button>
              )}
            </div>
          </div>

          {/* Packing Items Cards */}
          <div className="space-y-3">
            {items.map(item => (
              <div
                key={item.id}
                className={`p-5 rounded-2xl border transition-all ${
                  item.scanned 
                    ? 'bg-surface-900/40 border-emerald-500/40' 
                    : 'bg-surface-900 border-surface-800 shadow-md'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                        item.scanned ? 'bg-emerald-500 text-surface-950' : 'bg-surface-800 text-surface-400'
                      }`}>
                        {item.scanned ? <Check className="w-3 h-3 stroke-[3]" /> : item.quantity}
                      </span>
                      <h4 className="text-sm font-bold text-white">{item.name}</h4>
                    </div>
                    <p className="text-xs text-surface-400 pl-7">
                      SKU: <code className="text-surface-300 font-mono">{item.sku}</code> • Bin: <strong className="text-surface-200">{item.binLocation}</strong>
                    </p>
                    <p className="text-[11px] text-surface-500 pl-7">
                      Barcode: {item.barcode} • Stock Remaining: {item.stockRemaining} units
                    </p>
                  </div>

                  {/* Scan Laser Button */}
                  <div className="pl-7 sm:pl-0">
                    {item.scanned ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
                        <CheckCircle2 className="w-4 h-4" /> Verified in Box
                      </span>
                    ) : (
                      <button
                        onClick={() => handleScanItem(item.barcode)}
                        disabled={laserActive !== null}
                        className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-primary-500 hover:bg-primary-400 text-surface-950 font-black text-xs shadow-md shadow-primary-500/10 transition-transform transform active:scale-95"
                      >
                        <ScanLine className={`w-4 h-4 ${laserActive === item.barcode ? 'animate-pulse' : ''}`} />
                        {laserActive === item.barcode ? 'Scanning Laser...' : 'Simulate Scan'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Low Stock Warning Trigger */}
                {item.stockRemaining <= 3 && (
                  <div className="mt-3 pt-2 border-t border-surface-800/80 flex items-center gap-2 text-xs text-yellow-400">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Low Stock Warning: Only {item.stockRemaining} units left in warehouse. Automated reorder flagged.</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: Shipping Label & Carrier Integration (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Box Packing Summary */}
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Box className="w-4 h-4 text-primary-400" /> Carrier Label Dispatch
              </h3>
              <span className="text-[10px] font-bold bg-surface-800 text-surface-300 border border-surface-700 px-2 py-0.5 rounded">
                Shippo / USPS API
              </span>
            </div>

            <p className="text-xs text-surface-400">
              When all items are scanned, generate an official 4x6 thermal shipping label with a live USPS tracking barcode.
            </p>

            {/* Simulated 4x6 Thermal Shipping Label */}
            {shippingLabelGenerated ? (
              <div className="bg-white text-surface-950 p-6 rounded-2xl border border-surface-300 font-mono text-[11px] space-y-4 shadow-xl">
                <div className="flex justify-between items-start border-b-2 border-surface-950 pb-2">
                  <div>
                    <p className="font-black text-sm">USPS PRIORITY MAIL 2-DAY</p>
                    <p className="text-[10px]">SEVENTY ONE SERVICES LLC</p>
                    <p className="text-[9px] text-surface-700">60 FRANKLIN ST, EAST ORANGE, NJ 07017</p>
                  </div>
                  <div className="text-right font-black text-base border-2 border-surface-950 px-2 py-0.5">
                    P
                  </div>
                </div>

                <div className="pl-4 border-l-2 border-surface-400 py-1 space-y-0.5">
                  <p className="text-[9px] uppercase text-surface-600">SHIP TO:</p>
                  <p className="font-bold text-xs">MARCUS VANCE</p>
                  <p>142 ELM STREET</p>
                  <p>EAST ORANGE, NJ 07017</p>
                </div>

                {/* Simulated Barcode */}
                <div className="text-center pt-2 border-t-2 border-surface-950 space-y-1">
                  <div className="w-full h-12 bg-surface-950 flex items-center justify-center text-white text-[9px] font-sans tracking-widest">
                    ||| | ||||| |||| || ||||| ||||| || ||| |||| |||||
                  </div>
                  <p className="text-[9px] font-bold">USPS TRACKING: 9400 1000 0000 0000 0000 42</p>
                </div>
              </div>
            ) : (
              <div className="bg-surface-950 border border-surface-800 rounded-2xl p-8 text-center text-surface-500 space-y-2">
                <Barcode className="w-10 h-10 mx-auto text-surface-700" />
                <p className="text-xs font-semibold">Label ready to print upon box verification</p>
              </div>
            )}

            {/* Label & Dispatch Action Buttons */}
            <div className="space-y-2 pt-2">
              {!shippingLabelGenerated ? (
                <button
                  disabled={!allScanned}
                  onClick={handleGenerateLabel}
                  className="w-full bg-primary-500 hover:bg-primary-400 text-surface-950 font-black py-3.5 rounded-xl text-xs uppercase tracking-wider shadow-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  Generate USPS Shipping Label
                </button>
              ) : !orderComplete ? (
                <div className="space-y-2">
                  <button
                    onClick={() => window.print()}
                    className="w-full bg-surface-800 hover:bg-surface-700 text-white font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 border border-surface-700"
                  >
                    <Printer className="w-4 h-4" /> Print 4x6 Box Label
                  </button>
                  <button
                    onClick={handleCompleteOrder}
                    className="w-full bg-emerald-500 hover:bg-emerald-400 text-surface-950 font-black py-3.5 rounded-xl text-xs uppercase tracking-wider shadow-lg"
                  >
                    Mark Dispatched & Send Customer Tracking SMS
                  </button>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center text-emerald-400 space-y-1">
                  <CheckCircle2 className="w-6 h-6 mx-auto" />
                  <p className="text-xs font-bold">Fulfillment Cycle Completed!</p>
                  <p className="text-[11px] text-surface-400">Order inventory updated across POS and web store.</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-5 text-xs text-surface-400 space-y-2">
            <div className="flex items-center gap-2 text-white font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Real-Time Multi-Channel Sync
            </div>
            <p>
              Unlike third-party platforms that charge $50–$150/mo for inventory plugins, BCOS natively locks stock across in-store POS, online storefront, and warehouse picking queues simultaneously.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
