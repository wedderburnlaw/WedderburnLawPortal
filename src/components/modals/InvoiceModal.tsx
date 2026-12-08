import React, { useState, useEffect, useMemo, useRef } from 'react';
import { collection, doc, setDoc, addDoc, serverTimestamp, query, onSnapshot, getDoc } from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { Plus, Search, Package, Image as ImageIcon, User, Shield, UserCheck, Check, Clock, Calendar, Mail, Phone, X, History, Sparkles, Send, AlertCircle, CreditCard, RefreshCw } from 'lucide-react';
import { Invoice, InvoiceItem, InvoiceHistoryEntry } from '../../modules/dashboard/InvoicingModule';
import { Product, Customer } from '../../types';
import { formatDynamicTerms, buildStandardTerms } from '../../utils/termsHelper';
import { crmService } from '../../services/crmService';

export interface CustomerOption {
  id: string;
  name: string;
  email: string;
  phone?: string;
  type: 'portal' | 'guest' | 'invoice' | 'order';
  typeLabel: string;
  lifecycle: 'active' | 'lead' | 'past' | 'future';
  totalSpent?: number;
  lastActivity?: string;
}

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingInvoice?: Invoice | null;
  initialCustomer?: { name: string; email: string; phone?: string };
  activeLocationId: string;
}

export function InvoiceModal({ isOpen, onClose, editingInvoice, initialCustomer, activeLocationId }: InvoiceModalProps) {
  const [type, setType] = useState<'invoice' | 'estimate'>('invoice');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [discountType, setDiscountType] = useState<'fixed' | 'percent'>('fixed');
  const [discountValue, setDiscountValue] = useState<string | number>('0');
  const [depositInput, setDepositInput] = useState<string>('0');
  const [enablePaymentPlan, setEnablePaymentPlan] = useState<boolean>(false);
  const [planDeposit, setPlanDeposit] = useState<string>('0');
  const [planInstallments, setPlanInstallments] = useState<number>(3);
  const [planFrequency, setPlanFrequency] = useState<'weekly' | 'biweekly' | 'monthly'>('monthly');
  const [saveToCrm, setSaveToCrm] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [items, setItems] = useState<InvoiceItem[]>([
    { description: 'Service / Product Line Item', quantity: 1, unitPrice: 100, total: 100 }
  ]);

  // Customer dropdown & search state
  const [customerOptions, setCustomerOptions] = useState<CustomerOption[]>([]);
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const [customerFilter, setCustomerFilter] = useState<'all' | 'guest' | 'portal' | 'invoice' | 'order'>('all');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Inventory Products State for Checkout-style Invoice Builder
  const [products, setProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState('');

  // Product Module/Add-on selection states
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<Record<string, boolean>>({});

  // Close customer dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsCustomerDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch inventory products
  useEffect(() => {
    if (!isOpen) return;
    const q = query(collection(db, 'pos_products'));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() } as Product));
      setProducts(list);
    });
    return unsub;
  }, [isOpen]);

  // Fetch customers from CRM (pos_customers), past invoices (invoices), and sales orders (pos_orders)
  useEffect(() => {
    if (!isOpen) return;

    const unsubCrm = onSnapshot(collection(db, 'pos_customers'), (crmSnap) => {
      const crmList: CustomerOption[] = [];
      crmSnap.forEach(d => {
        const data = d.data();
        const fullName = `${data.firstName || ''} ${data.lastName || ''}`.trim() || 'Guest Customer';
        const email = (data.email || '').toLowerCase().trim();
        if (email) {
          const isPortal = !!data.authUid;
          crmList.push({
            id: d.id,
            name: fullName,
            email,
            phone: data.phone || '',
            type: isPortal ? 'portal' : 'guest',
            typeLabel: isPortal ? 'Portal Account' : 'Guest (No Account)',
            lifecycle: data.lifecycleStatus || (data.isLead ? 'lead' : (data.totalSpent || 0) > 0 ? 'active' : 'lead'),
            totalSpent: data.totalSpent || 0,
            lastActivity: data.lastPurchaseDate?.toDate ? data.lastPurchaseDate.toDate().toLocaleDateString() : undefined
          });
        }
      });

      // Also listen to invoices to capture past invoiced emails not yet in pos_customers
      const unsubInvoices = onSnapshot(collection(db, 'invoices'), (invSnap) => {
        const invMap = new Map<string, CustomerOption>();
        invSnap.forEach(invDoc => {
          const invData = invDoc.data();
          const email = (invData.clientEmail || '').toLowerCase().trim();
          if (email && !crmList.some(c => c.email === email) && !invMap.has(email)) {
            invMap.set(email, {
              id: `inv-${invDoc.id}`,
              name: invData.clientName || 'Invoiced Client',
              email,
              phone: invData.clientPhone || '',
              type: 'invoice',
              typeLabel: 'Past Invoiced',
              lifecycle: invData.type === 'estimate' ? 'lead' : 'active',
              totalSpent: invData.totalAmount || 0,
              lastActivity: invData.dueDate || 'Past Invoice'
            });
          }
        });

        // Also listen to pos_orders to capture guest buyers
        const unsubOrders = onSnapshot(collection(db, 'pos_orders'), (orderSnap) => {
          const orderMap = new Map<string, CustomerOption>();
          orderSnap.forEach(ordDoc => {
            const ordData = ordDoc.data();
            const email = (ordData.customerEmail || '').toLowerCase().trim();
            if (
              email &&
              !crmList.some(c => c.email === email) &&
              !invMap.has(email) &&
              !orderMap.has(email)
            ) {
              orderMap.set(email, {
                id: `order-${ordDoc.id}`,
                name: ordData.customerName || 'Store Buyer',
                email,
                phone: ordData.customerPhone || '',
                type: 'order',
                typeLabel: 'Sales Customer',
                lifecycle: 'active',
                totalSpent: ordData.total || 0,
                lastActivity: ordData.timestamp?.toDate ? ordData.timestamp.toDate().toLocaleDateString() : undefined
              });
            }
          });

          // Combine deduplicated lists
          const combined = [...crmList, ...Array.from(invMap.values()), ...Array.from(orderMap.values())];
          // Sort by total spent and presence of name
          combined.sort((a, b) => (b.totalSpent || 0) - (a.totalSpent || 0));
          setCustomerOptions(combined);
        });

        return () => {
          unsubOrders();
        };
      });

      return () => {
        unsubInvoices();
      };
    });

    return () => unsubCrm();
  }, [isOpen]);

  const handleSelectCustomer = (c: CustomerOption) => {
    setClientName(c.name);
    setClientEmail(c.email);
    if (c.phone) setClientPhone(c.phone);
    setIsCustomerDropdownOpen(false);
    setCustomerSearchQuery('');
  };

  const handleClearSelectedCustomer = () => {
    setClientName('');
    setClientEmail('');
    setClientPhone('');
    setCustomerSearchQuery('');
  };

  const filteredCustomerOptions = useMemo(() => {
    return customerOptions.filter(c => {
      if (customerFilter !== 'all' && c.type !== customerFilter) {
        return false;
      }
      if (!customerSearchQuery.trim()) return true;
      const q = customerSearchQuery.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone && c.phone.includes(q))
      );
    });
  }, [customerOptions, customerFilter, customerSearchQuery]);

  // Helper to extract modules/options/addons from a product
  const getProductOptions = (prod: Product): any[] => {
    if (!prod) return [];
    if (Array.isArray(prod.modules) && prod.modules.length > 0) return prod.modules;
    if (Array.isArray((prod as any).options) && (prod as any).options.length > 0) return (prod as any).options;
    if (Array.isArray((prod as any).addons) && (prod as any).addons.length > 0) return (prod as any).addons;
    return [];
  };

  const handleAddProductWithOptions = (product: Product, addonModules: any[] = []) => {
    setItems(prevItems => {
      let current = [...prevItems];

      // If the current list consists only of the initial blank/placeholder item, replace it
      const isPlaceholder = (list: InvoiceItem[]) => {
        if (list.length !== 1) return false;
        const first = list[0];
        const desc = (first.description || '').trim().toLowerCase();
        return (
          desc === 'service / product line item' ||
          desc === '' ||
          (desc === 'line item' && Number(first.unitPrice) === 100)
        );
      };

      if (isPlaceholder(current)) {
        current = [];
      }

      const cleanBaseName = (product.name || '').replace(/^bcos\s*[-–:]\s*/i, '').replace(/^bcos\s+/i, '').trim() || product.name || 'Product';
      const basePrice = Number(product.price || 0);

      // 1. Add or increment base product
      const existingBaseIdx = current.findIndex(
        item => item.description === cleanBaseName || item.description === product.name
      );

      if (existingBaseIdx > -1) {
        const existing = current[existingBaseIdx];
        const newQty = Number(existing.quantity || 0) + 1;
        current[existingBaseIdx] = {
          ...existing,
          quantity: newQty,
          total: newQty * (Number(existing.unitPrice) || 0)
        };
      } else {
        current.push({
          description: cleanBaseName,
          quantity: 1,
          unitPrice: basePrice,
          total: basePrice
        });
      }

      // 2. Add each selected addon / module
      addonModules.forEach(mod => {
        const rawName = mod.name || 'Add-on';
        const cleanModName = rawName.replace(/^bcos\s*[-–:]\s*/i, '').replace(/^bcos\s+/i, '').trim();
        const modDesc = cleanModName.toLowerCase().includes('add-on') || cleanModName.toLowerCase().includes('module')
          ? cleanModName
          : `${cleanModName} (Add-on)`;
        const modPrice = Number(mod.price || 0);

        const existingModIdx = current.findIndex(
          item => item.description === modDesc || item.description === cleanModName
        );

        if (existingModIdx > -1) {
          const existing = current[existingModIdx];
          const newQty = Number(existing.quantity || 0) + 1;
          current[existingModIdx] = {
            ...existing,
            quantity: newQty,
            total: newQty * (Number(existing.unitPrice) || 0)
          };
        } else {
          current.push({
            description: modDesc,
            quantity: 1,
            unitPrice: modPrice,
            total: modPrice
          });
        }
      });

      return current;
    });
  };

  const handleAddProductToInvoice = (product: Product) => {
    handleAddProductWithOptions(product, []);
  };

  const handleProductAddClick = (product: Product) => {
    const opts = getProductOptions(product);
    if (opts.length > 0) {
      if (expandedProductId === product.id) {
        setExpandedProductId(null);
      } else {
        setExpandedProductId(product.id);
        setSelectedAddons({});
      }
    } else {
      handleAddProductWithOptions(product, []);
    }
  };

  useEffect(() => {
    if (editingInvoice) {
      setType(editingInvoice.type || 'invoice');
      setClientName(editingInvoice.clientName || '');
      setClientEmail(editingInvoice.clientEmail || '');
      setClientPhone(editingInvoice.clientPhone || '');
      setDueDate(editingInvoice.dueDate || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);
      setNotes(editingInvoice.notes || '');
      setDiscountType(editingInvoice.discountType || 'fixed');
      setDiscountValue(editingInvoice.discountValue !== undefined ? editingInvoice.discountValue : (editingInvoice.discountAmount || 0));
      setDepositInput(editingInvoice.depositAmount !== undefined ? String(editingInvoice.depositAmount) : '0');
      if (editingInvoice.paymentPlan && editingInvoice.paymentPlan.enabled) {
        setEnablePaymentPlan(true);
        setPlanDeposit(String(editingInvoice.paymentPlan.depositAmount || editingInvoice.depositAmount || 0));
        setPlanInstallments(editingInvoice.paymentPlan.numberOfInstallments || 3);
        setPlanFrequency(editingInvoice.paymentPlan.frequency || 'monthly');
      } else {
        setEnablePaymentPlan(false);
        setPlanDeposit(editingInvoice.depositAmount !== undefined ? String(editingInvoice.depositAmount) : '0');
        setPlanInstallments(3);
        setPlanFrequency('monthly');
      }
      setItems(editingInvoice.items?.length > 0 ? editingInvoice.items : [{ description: 'Service / Product Line Item', quantity: 1, unitPrice: 100, total: 100 }]);
    } else if (initialCustomer) {
      setType('invoice');
      setClientName(initialCustomer.name || '');
      setClientEmail(initialCustomer.email || '');
      setClientPhone(initialCustomer.phone || '');
      setDueDate(new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);
      setNotes('');
      setDiscountType('fixed');
      setDiscountValue(0);
      setDepositInput('0');
      setEnablePaymentPlan(false);
      setPlanDeposit('0');
      setPlanInstallments(3);
      setPlanFrequency('monthly');
      setItems([{ description: 'Service / Product Line Item', quantity: 1, unitPrice: 100, total: 100 }]);
    } else {
      setType('invoice');
      setClientName('');
      setClientEmail('');
      setClientPhone('');
      setDueDate(new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);
      setNotes('');
      setDiscountType('fixed');
      setDiscountValue(0);
      setDepositInput('0');
      setEnablePaymentPlan(false);
      setPlanDeposit('0');
      setPlanInstallments(3);
      setPlanFrequency('monthly');
      setItems([{ description: 'Service / Product Line Item', quantity: 1, unitPrice: 100, total: 100 }]);
    }
  }, [editingInvoice, initialCustomer, isOpen]);

  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
  }, [items]);

  const discountCalculated = useMemo(() => {
    const val = parseFloat(String(discountValue)) || 0;
    if (val <= 0) return 0;
    if (discountType === 'percent') {
      return Math.min(subtotal, (subtotal * val) / 100);
    }
    return Math.min(subtotal, val);
  }, [subtotal, discountType, discountValue]);

  const totalAmount = useMemo(() => {
    return Math.max(0, subtotal - discountCalculated);
  }, [subtotal, discountCalculated]);

  const calculatedSchedule = useMemo(() => {
    if (!enablePaymentPlan || totalAmount <= 0) return null;

    const parsedDeposit = parseFloat(planDeposit) || 0;
    const validDeposit = Math.max(0, Math.min(totalAmount, parsedDeposit));
    const remainingToSplit = Math.max(0, totalAmount - validDeposit);
    const numInstallments = Math.max(1, Math.min(24, Number(planInstallments) || 1));
    const perInstallment = remainingToSplit > 0 ? +(remainingToSplit / numInstallments).toFixed(2) : 0;

    const baseDate = dueDate ? new Date(dueDate) : new Date();
    const intervalDays = planFrequency === 'weekly' ? 7 : planFrequency === 'biweekly' ? 14 : 30;

    const schedule: any[] = [];
    let currentNum = 1;

    if (validDeposit > 0) {
      schedule.push({
        number: currentNum++,
        label: 'Initial Down Payment',
        amount: validDeposit,
        dueDate: baseDate.toISOString().split('T')[0],
        status: 'pending'
      });
    }

    let allocated = 0;
    for (let i = 1; i <= numInstallments; i++) {
      const stepDate = new Date(baseDate.getTime() + (validDeposit > 0 ? i : (i - 1)) * intervalDays * 86400000);
      const isLast = i === numInstallments;
      const thisAmount = isLast ? +(remainingToSplit - allocated).toFixed(2) : perInstallment;
      allocated += thisAmount;

      schedule.push({
        number: currentNum++,
        label: numInstallments === 1 ? 'Remaining Balance' : `Installment ${i} of ${numInstallments}`,
        amount: Math.max(0, thisAmount),
        dueDate: stepDate.toISOString().split('T')[0],
        status: 'pending'
      });
    }

    return {
      enabled: true,
      depositAmount: validDeposit,
      numberOfInstallments: numInstallments,
      frequency: planFrequency,
      installmentAmount: perInstallment,
      schedule
    };
  }, [enablePaymentPlan, totalAmount, planDeposit, planInstallments, planFrequency, dueDate]);

  // Dynamic Terms Synchronization: Keep numbers in notes synchronized with current totals and installments
  const prevNumbersRef = useRef<{ total: number; deposit: number; planKey: string }>({ total: 0, deposit: 0, planKey: '' });

  useEffect(() => {
    const validDeposit = parseFloat(depositInput) || 0;
    const planKey = enablePaymentPlan && calculatedSchedule
      ? `${calculatedSchedule.depositAmount}-${calculatedSchedule.numberOfInstallments}-${calculatedSchedule.frequency}-${calculatedSchedule.installmentAmount}`
      : 'no-plan';

    if (!notes) {
      prevNumbersRef.current = { total: totalAmount, deposit: validDeposit, planKey };
      return;
    }

    if (
      prevNumbersRef.current.total !== totalAmount ||
      prevNumbersRef.current.deposit !== validDeposit ||
      prevNumbersRef.current.planKey !== planKey
    ) {
      if (
        /deposit|\{total\}|\{deposit\}|\{balance\}|final\s+.*?\(\$|installments\s+of\s+\$|payment\s+plan/i.test(notes)
      ) {
        const updated = formatDynamicTerms(notes, {
          total: totalAmount,
          deposit: validDeposit,
          plan: calculatedSchedule
        });
        if (updated !== notes) {
          setNotes(updated);
        }
      }
      prevNumbersRef.current = { total: totalAmount, deposit: validDeposit, planKey };
    }
  }, [totalAmount, depositInput, calculatedSchedule, enablePaymentPlan]);

  const handleAddItem = () => {
    setItems([...items, { description: '', quantity: 1, unitPrice: 0, total: 0 }]);
  };

  const handleItemChange = (index: number, field: keyof InvoiceItem, val: any) => {
    const updated = [...items];
    const item = { ...updated[index], [field]: val };
    if (field === 'quantity' || field === 'unitPrice') {
      const q = val === '' ? 0 : Number(val);
      const other = field === 'quantity' ? (Number(item.unitPrice) || 0) : (Number(item.quantity) || 0);
      item.total = q * other;
    }
    updated[index] = item;
    setItems(updated);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length === 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const handleSave = async (isSendAction: boolean) => {
    if (!clientName.trim() || !clientEmail.trim()) {
      alert('Please fill out client name and email.');
      return;
    }

    const parsedDeposit = parseFloat(depositInput);
    const validDeposit = isNaN(parsedDeposit) || parsedDeposit < 0 ? 0 : Math.min(totalAmount, parsedDeposit);

    const invNum = editingInvoice?.invoiceNumber || (type === 'estimate' ? `EST-${Math.floor(100000 + Math.random() * 900000)}` : `INV-${Math.floor(100000 + Math.random() * 900000)}`);

    let nextStatus: any = editingInvoice?.status || 'draft';
    if (isSendAction) {
      nextStatus = 'sent';
    } else if (nextStatus !== 'paid' && nextStatus !== 'partial') {
      nextStatus = 'draft';
    }

    const existingHistory: InvoiceHistoryEntry[] = editingInvoice?.history || [];
    const newHistoryEntry: InvoiceHistoryEntry = isSendAction
      ? {
          action: 'sent',
          timestamp: new Date().toISOString(),
          recipient: clientEmail.trim().toLowerCase(),
          channel: 'email',
          notes: `Dispatched to ${clientEmail.trim().toLowerCase()}`
        }
      : {
          action: editingInvoice ? 'draft_saved' : 'draft_created',
          timestamp: new Date().toISOString(),
          notes: editingInvoice ? 'Draft updated' : 'Draft created'
        };

    const emailClean = clientEmail.trim().toLowerCase();
    const payload: any = {
      invoiceNumber: invNum,
      type,
      clientName: clientName.trim(),
      clientEmail: emailClean,
      customerEmail: emailClean,
      email: emailClean,
      clientPhone: clientPhone.trim(),
      status: nextStatus,
      items,
      subtotal,
      tax: 0,
      discountType,
      discountValue: Number(discountValue) || 0,
      discountAmount: discountCalculated,
      depositAmount: calculatedSchedule ? calculatedSchedule.depositAmount : validDeposit,
      ...(calculatedSchedule ? { paymentPlan: calculatedSchedule } : (editingInvoice?.paymentPlan && !enablePaymentPlan ? { paymentPlan: null } : {})),
      totalAmount,
      paidAmount: nextStatus === 'paid'
        ? (Number(editingInvoice?.paidAmount) > 0 ? Number(editingInvoice?.paidAmount) : totalAmount)
        : Number(editingInvoice?.paidAmount || 0),
      dueDate,
      notes,
      createdAt: editingInvoice?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
      history: [...existingHistory, newHistoryEntry]
    };

    if (nextStatus === 'paid') {
      payload.paidAt = (editingInvoice as any)?.paidAt || serverTimestamp();
    }

    if (isSendAction) {
      payload.sentAt = serverTimestamp();
      payload.lastSentAt = serverTimestamp();
    }

    if (editingInvoice?.contractId) payload.contractId = editingInvoice.contractId;
    if (editingInvoice?.contractNumber) payload.contractNumber = editingInvoice.contractNumber;
    if (editingInvoice?.contractStatus) payload.contractStatus = editingInvoice.contractStatus;

    setIsSubmitting(true);
    try {
      if (editingInvoice) {
        await setDoc(doc(db, 'invoices', editingInvoice.id), payload, { merge: true });
      } else {
        await addDoc(collection(db, 'invoices'), { ...payload, locationId: activeLocationId });
      }

      // Automatically track / update customer in CRM pos_customers
      if (saveToCrm && clientEmail) {
        const emailLower = clientEmail.trim().toLowerCase();
        const customerRef = doc(db, 'pos_customers', emailLower);
        const customerSnap = await getDoc(customerRef);

        const nameParts = clientName.trim().split(' ');
        const firstName = nameParts[0] || 'Client';
        const lastName = nameParts.slice(1).join(' ') || '';

        if (customerSnap.exists()) {
          const currentData = customerSnap.data();
          const existingTags = currentData.tags || [];
          const updatedTags = existingTags.includes('Invoice Client') ? existingTags : [...existingTags, 'Invoice Client'];
          await setDoc(customerRef, {
            phone: clientPhone ? clientPhone.trim() : (currentData.phone || ''),
            tags: updatedTags,
            lifecycleStatus: currentData.lifecycleStatus || (type === 'estimate' ? 'lead' : 'active'),
            updatedAt: serverTimestamp()
          }, { merge: true });
        } else {
          await setDoc(customerRef, {
            id: emailLower,
            firstName,
            lastName,
            email: emailLower,
            phone: clientPhone ? clientPhone.trim() : '',
            notes: notes ? `Notes: ${notes} (from ${invNum})` : `Invoiced via ${invNum}`,
            tags: ['Invoice Client'],
            totalSpent: 0,
            loyaltyPoints: 0,
            authUid: null,
            isGuest: true,
            lifecycleStatus: type === 'estimate' ? 'lead' : 'active',
            createdAt: serverTimestamp(),
            lastPurchaseDate: serverTimestamp()
          });
        }

        if (nextStatus === 'paid') {
          const amtToRecord = (payload.paidAmount > 0) ? payload.paidAmount : totalAmount;
          await crmService.recordPaymentForCustomer(
            amtToRecord,
            {
              email: emailLower,
              name: clientName.trim(),
              phone: clientPhone ? clientPhone.trim() : ''
            },
            { invoiceId: invNum, method: 'manual' }
          );
        }
      }

      // If user explicitly chose Send to Client, trigger API dispatch
      if (isSendAction) {
        const link = `${window.location.origin}/checkout?invoice=${invNum}`;
        try {
          await fetch('/api/invoice-send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              invoiceId: invNum,
              clientName: clientName.trim(),
              clientEmail: clientEmail.trim().toLowerCase(),
              clientPhone: clientPhone.trim(),
              amount: totalAmount.toFixed(2),
              dueDate,
              notes,
              type,
              items,
              checkoutUrl: link,
              paymentPlan: calculatedSchedule || undefined
            })
          });
        } catch (sendErr) {
          console.warn('Could not auto-send invoice dispatch:', sendErr);
        }
        alert(`Document #${invNum} saved and sent to ${clientEmail}!`);
      } else {
        alert(`Document #${invNum} saved as draft.`);
      }

      onClose();
    } catch (err: any) {
      console.error(err);
      alert('Failed to save document: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-5xl p-6 space-y-6 max-h-[90vh] overflow-y-auto custom-scrollbar">
        <h2 className="text-xl font-bold text-surface-100 border-b border-surface-800 pb-4">
          {editingInvoice ? 'Edit Document' : 'Create New Invoice or Estimate'}
        </h2>

        <form onSubmit={(e) => { e.preventDefault(); handleSave(false); }} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Client info & line items (Col-span 7) */}
            <div className="lg:col-span-7 space-y-6">
              {/* Type Switcher */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setType('invoice')}
                  className={`py-3 rounded-xl font-bold text-sm transition-all border ${
                    type === 'invoice' ? 'bg-sky-600 text-white border-sky-500 shadow-lg shadow-sky-900/30' : 'bg-surface-950 text-surface-400 border-surface-800'
                  }`}
                >
                  Invoice (Bill for payment)
                </button>
                <button
                  type="button"
                  onClick={() => setType('estimate')}
                  className={`py-3 rounded-xl font-bold text-sm transition-all border ${
                    type === 'estimate' ? 'bg-purple-600 text-white border-purple-500 shadow-lg shadow-purple-900/30' : 'bg-surface-950 text-surface-400 border-surface-800'
                  }`}
                >
                  Estimate / Quote (Pre-approval)
                </button>
              </div>

              {/* Type Mode Notice */}
              {type === 'estimate' ? (
                <div className="p-3 bg-purple-950/30 border border-purple-500/30 rounded-xl text-xs text-purple-300 flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block font-bold text-surface-100 mb-0.5">Pre-Approval Estimate / Inquiry Mode</strong>
                    <p className="text-purple-300/80 leading-relaxed">
                      Clients see their requested modules and scope in their portal, but dollar pricing, payment progress, and pay buttons remain hidden until officially classified as an <strong>Invoice</strong>.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-sky-950/30 border border-sky-500/30 rounded-xl text-xs text-sky-300 flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block font-bold text-surface-100 mb-0.5">Official Invoice Mode</strong>
                    <p className="text-sky-300/80 leading-relaxed">
                      Itemized prices, payment buttons, and payment plans are live and fully active for the customer in their portal and online checkout.
                    </p>
                  </div>
                </div>
              )}

              {/* Customer Search & Quick Select Combobox */}
              <div className="bg-surface-950/70 border border-surface-800 rounded-2xl p-4 space-y-3 relative" ref={dropdownRef}>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-surface-200 uppercase tracking-wider flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-sky-400" />
                    Customer / Past Email Search
                  </label>
                  {(clientEmail || clientName) && (
                    <button
                      type="button"
                      onClick={handleClearSelectedCustomer}
                      className="text-xs text-surface-400 hover:text-surface-200 flex items-center gap-1 bg-transparent border-none cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Clear / New Custom
                    </button>
                  )}
                </div>

                <div className="relative">
                  <div className="relative">
                    <Search className="w-4 h-4 text-surface-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={customerSearchQuery}
                      onChange={(e) => {
                        setCustomerSearchQuery(e.target.value);
                        setIsCustomerDropdownOpen(true);
                      }}
                      onFocus={() => setIsCustomerDropdownOpen(true)}
                      placeholder="Search past customers by name, email, or phone..."
                      className="w-full bg-surface-900 border border-surface-800 rounded-xl pl-9 pr-4 py-2.5 text-xs text-surface-100 placeholder-surface-500 focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  {/* Dropdown Menu */}
                  {isCustomerDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-2 bg-surface-900 border border-surface-750 rounded-2xl shadow-2xl z-50 max-h-72 overflow-hidden flex flex-col">
                      {/* Filter Pills */}
                      <div className="p-2 border-b border-surface-800 bg-surface-950/80 flex items-center gap-1.5 overflow-x-auto text-[11px]">
                        <button
                          type="button"
                          onClick={() => setCustomerFilter('all')}
                          className={`px-2.5 py-1 rounded-lg font-medium transition-colors border-none cursor-pointer ${
                            customerFilter === 'all' ? 'bg-sky-500 text-white' : 'bg-surface-800 text-surface-400 hover:text-surface-200'
                          }`}
                        >
                          All ({customerOptions.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomerFilter('guest')}
                          className={`px-2.5 py-1 rounded-lg font-medium transition-colors border-none cursor-pointer ${
                            customerFilter === 'guest' ? 'bg-amber-500 text-surface-950 font-bold' : 'bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                          }`}
                        >
                          👤 Guests (No Account)
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomerFilter('portal')}
                          className={`px-2.5 py-1 rounded-lg font-medium transition-colors border-none cursor-pointer ${
                            customerFilter === 'portal' ? 'bg-green-500 text-surface-950 font-bold' : 'bg-green-500/10 text-green-300 hover:bg-green-500/20'
                          }`}
                        >
                          🛡️ Portal Accounts
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomerFilter('invoice')}
                          className={`px-2.5 py-1 rounded-lg font-medium transition-colors border-none cursor-pointer ${
                            customerFilter === 'invoice' ? 'bg-sky-600 text-white' : 'bg-surface-800 text-surface-400 hover:text-surface-200'
                          }`}
                        >
                          🧾 Past Invoices
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomerFilter('order')}
                          className={`px-2.5 py-1 rounded-lg font-medium transition-colors border-none cursor-pointer ${
                            customerFilter === 'order' ? 'bg-purple-600 text-white' : 'bg-surface-800 text-surface-400 hover:text-surface-200'
                          }`}
                        >
                          🛍️ Sales
                        </button>
                      </div>

                      {/* List */}
                      <div className="overflow-y-auto custom-scrollbar divide-y divide-surface-800/60 max-h-60">
                        {filteredCustomerOptions.length === 0 ? (
                          <div className="p-4 text-center text-xs text-surface-500">
                            No matching customers found. You can fill out the fields below manually.
                          </div>
                        ) : (
                          filteredCustomerOptions.slice(0, 30).map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => handleSelectCustomer(c)}
                              className="w-full text-left p-2.5 hover:bg-surface-800/70 transition-colors flex items-center justify-between gap-3 group border-none bg-transparent cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-xs text-surface-100 truncate group-hover:text-sky-300">
                                    {c.name}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                                      c.type === 'portal'
                                        ? 'bg-green-500/10 text-green-400 border-green-500/20'
                                        : c.type === 'guest'
                                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                        : c.type === 'invoice'
                                        ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                                        : 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                                    }`}
                                  >
                                    {c.typeLabel}
                                  </span>
                                </div>
                                <div className="flex items-center gap-3 text-[11px] text-surface-400 mt-0.5">
                                  <span className="truncate flex items-center gap-1">
                                    <Mail className="w-3 h-3 text-surface-500 shrink-0" />
                                    {c.email}
                                  </span>
                                  {c.phone && (
                                    <span className="truncate flex items-center gap-1">
                                      <Phone className="w-3 h-3 text-surface-500 shrink-0" />
                                      {c.phone}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                {c.totalSpent !== undefined && c.totalSpent > 0 && (
                                  <span className="text-[11px] font-mono text-emerald-400 font-bold block">
                                    ${c.totalSpent.toFixed(2)}
                                  </span>
                                )}
                                <span className="text-[10px] text-surface-500">
                                  Click to Select
                                </span>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Client Info Inputs */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">
                    Client Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={e => setClientName(e.target.value)}
                    placeholder="John Doe / Business Name"
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">
                    Client Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={clientEmail}
                    onChange={e => setClientEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">
                    Client Phone
                  </label>
                  <input
                    type="tel"
                    value={clientPhone}
                    onChange={e => setClientPhone(e.target.value)}
                    placeholder="(555) 123-4567"
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={e => setDueDate(e.target.value)}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-semibold text-surface-300 uppercase tracking-wider">
                      Deposit Required ($)
                    </label>
                    <span className="text-[10px] font-mono text-surface-400">
                      Max: ${totalAmount.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max={totalAmount}
                    step="0.01"
                    value={depositInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        setDepositInput('');
                        return;
                      }
                      const num = parseFloat(val);
                      if (num < 0) {
                        setDepositInput('0');
                      } else if (num > totalAmount) {
                        // User attempted to enter more than total
                        setDepositInput(totalAmount.toString());
                      } else {
                        setDepositInput(val);
                      }
                    }}
                    onBlur={() => {
                      const num = parseFloat(depositInput);
                      if (isNaN(num) || num <= 0) {
                        setDepositInput('0');
                      } else if (num > totalAmount) {
                        setDepositInput(totalAmount.toString());
                      }
                    }}
                    placeholder="0.00"
                    className={`w-full bg-surface-950 border rounded-xl px-4 py-2.5 text-sm text-surface-100 font-mono focus:outline-none ${
                      parseFloat(depositInput) > totalAmount ? 'border-rose-500 focus:border-rose-500' : 'border-surface-800 focus:border-sky-500'
                    }`}
                  />
                  {parseFloat(depositInput) > totalAmount && (
                    <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> Deposit cannot exceed total amount due.
                    </p>
                  )}
                </div>
                <div className="flex items-center pt-6">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-surface-300 hover:text-surface-100">
                    <input
                      type="checkbox"
                      checked={saveToCrm}
                      onChange={e => setSaveToCrm(e.target.checked)}
                      className="w-4 h-4 rounded text-sky-600 bg-surface-950 border-surface-700 focus:ring-0 focus:ring-offset-0"
                    />
                    <span>Save / Track in CRM (keeps track of guests without an account)</span>
                  </label>
                </div>
              </div>

              {/* Notes / Terms */}
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider">
                    Invoice Notes &amp; Terms (Optional)
                  </label>

                  {/* Dynamic Terms Quick Actions */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        const validDep = parseFloat(depositInput) || 0;
                        const generated = buildStandardTerms(totalAmount, validDep, calculatedSchedule);
                        setNotes(generated);
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold text-sky-400 bg-sky-500/10 hover:bg-sky-500/20 rounded-lg transition-colors border border-sky-500/20 flex items-center gap-1 cursor-pointer"
                      title="Insert standard terms with live numbers"
                    >
                      <Sparkles className="w-3 h-3 text-sky-400" />
                      <span>Auto-Generate Terms</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const validDep = parseFloat(depositInput) || 0;
                        const synced = formatDynamicTerms(notes, {
                          total: totalAmount,
                          deposit: validDep,
                          plan: calculatedSchedule
                        });
                        setNotes(synced);
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 rounded-lg transition-colors border border-emerald-500/20 flex items-center gap-1 cursor-pointer"
                      title="Recalculate any numbers in notes with current total and deposit"
                    >
                      <RefreshCw className="w-3 h-3 text-emerald-400" />
                      <span>Sync Numbers</span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Payment terms, special delivery instructions, or notes for the customer..."
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm sm:text-xs text-surface-100 placeholder-surface-600 focus:outline-none focus:border-sky-500 min-h-[85px] leading-relaxed transition-colors font-sans"
                />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-surface-400 pt-0.5">
                  <span className="flex items-center gap-1 text-emerald-400/90 font-medium">
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span>Live Math Sync: Terms numbers update automatically as items or deposits change.</span>
                  </span>
                  <span className="font-mono text-surface-500 text-[10px]">
                    Supports {'{total}'}, {'{deposit}'}, {'{balance}'}
                  </span>
                </div>
              </div>

              {/* Line Items */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-semibold text-surface-300 uppercase tracking-wider">Line Items</label>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="text-xs font-bold text-sky-400 hover:text-sky-300 flex items-center gap-1 border-none bg-transparent cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Custom Item
                  </button>
                </div>

                {items.map((item, idx) => (
                  <div key={idx} className="flex flex-col sm:grid sm:grid-cols-12 gap-2 items-center bg-surface-950 p-3 rounded-xl border border-surface-800">
                    <div className="w-full sm:col-span-6">
                      <input
                        type="text"
                        placeholder="Item description..."
                        value={item.description}
                        onChange={e => handleItemChange(idx, 'description', e.target.value)}
                        className="w-full bg-surface-900 border border-surface-800 rounded-lg px-3 py-1.5 text-sm text-surface-100 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2 w-full sm:col-span-5">
                      <div className="w-1/2">
                        <input
                          type="number"
                          min="1"
                          placeholder="Qty"
                          value={item.quantity}
                          onChange={e => handleItemChange(idx, 'quantity', Number(e.target.value))}
                          className="w-full bg-surface-900 border border-surface-800 rounded-lg px-2 py-1.5 text-sm text-surface-100 text-center focus:outline-none"
                        />
                      </div>
                      <div className="w-1/2">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Price"
                          value={item.unitPrice === 0 && item.unitPrice !== '0' ? '' : item.unitPrice}
                          onChange={e => handleItemChange(idx, 'unitPrice', e.target.value)}
                          className="w-full bg-surface-900 border border-surface-800 rounded-lg px-2 py-1.5 text-sm text-surface-100 font-mono focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="w-full sm:col-span-1 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="w-full sm:w-auto p-1 text-rose-400 hover:text-rose-300 text-xs font-bold bg-rose-500/10 sm:bg-transparent rounded-lg border-none cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Discount & Totals Section */}
              <div className="bg-surface-950 p-4 rounded-xl border border-surface-800 space-y-3 font-sans">
                {/* Discount Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-800/60">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-surface-300 uppercase tracking-wider">Discount:</span>
                    <div className="inline-flex rounded-lg border border-surface-700 bg-surface-900 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setDiscountType('fixed')}
                        className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer border-none ${
                          discountType === 'fixed' ? 'bg-sky-600 text-white shadow-sm' : 'bg-transparent text-surface-400 hover:text-surface-200'
                        }`}
                      >
                        $ Fixed
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscountType('percent')}
                        className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer border-none ${
                          discountType === 'percent' ? 'bg-sky-600 text-white shadow-sm' : 'bg-transparent text-surface-400 hover:text-surface-200'
                        }`}
                      >
                        % Percent
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={discountValue === 0 && discountValue !== '0' ? '' : discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      placeholder={discountType === 'percent' ? '0%' : '$0.00'}
                      className="w-28 bg-surface-900 border border-surface-750 rounded-lg px-3 py-1.5 text-sm text-surface-100 text-right focus:outline-none focus:border-sky-500 font-mono"
                    />
                    {discountCalculated > 0 && (
                      <span className="text-xs text-rose-400 font-mono font-semibold">
                        (-${discountCalculated.toFixed(2)})
                      </span>
                    )}
                  </div>
                </div>

                {/* Subtotal & Discount Breakdown */}
                <div className="flex justify-between items-center text-xs text-surface-400 font-mono">
                  <span>Subtotal:</span>
                  <span className="text-surface-200 font-semibold">${subtotal.toFixed(2)}</span>
                </div>

                {discountCalculated > 0 && (
                  <div className="flex justify-between items-center text-xs text-rose-400 font-mono">
                    <span>Discount Applied:</span>
                    <span>-${discountCalculated.toFixed(2)}</span>
                  </div>
                )}

                {/* Final Total Amount Due */}
                <div className="flex justify-between items-center font-mono pt-2 border-t border-surface-800">
                  <span className="text-surface-300 font-bold uppercase text-xs">Total Amount Due:</span>
                  <span className="text-2xl font-black text-emerald-400">${totalAmount.toFixed(2)}</span>
                </div>
              </div>

              {/* Automated Payment Plan & Installments Builder */}
              <div className="bg-surface-950 p-4 rounded-xl border border-surface-800 space-y-3 font-sans">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-emerald-400" />
                    <div>
                      <span className="text-xs font-bold text-surface-200 uppercase tracking-wider block">
                        Payment Plan / Installments
                      </span>
                      <span className="text-[11px] text-surface-400">
                        Allow client to pay in structured, automated installments
                      </span>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enablePaymentPlan}
                      onChange={e => setEnablePaymentPlan(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-surface-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-surface-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                  </label>
                </div>

                {enablePaymentPlan && (
                  <div className="pt-3 border-t border-surface-800 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {/* Down Payment / Deposit */}
                      <div>
                        <label className="block text-[11px] font-semibold text-surface-400 uppercase mb-1">
                          Down Payment ($)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="$0.00"
                          value={planDeposit === '0' ? '' : planDeposit}
                          onChange={e => setPlanDeposit(e.target.value)}
                          className="w-full bg-surface-900 border border-surface-750 rounded-lg px-2.5 py-1.5 text-xs text-surface-100 font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      {/* Number of Installments */}
                      <div>
                        <label className="block text-[11px] font-semibold text-surface-400 uppercase mb-1">
                          Installments
                        </label>
                        <select
                          value={planInstallments}
                          onChange={e => setPlanInstallments(Number(e.target.value))}
                          className="w-full bg-surface-900 border border-surface-750 rounded-lg px-2.5 py-1.5 text-xs text-surface-100 focus:outline-none focus:border-emerald-500"
                        >
                          <option value={2}>2 Installments</option>
                          <option value={3}>3 Installments</option>
                          <option value={4}>4 Installments</option>
                          <option value={6}>6 Installments</option>
                          <option value={12}>12 Installments</option>
                        </select>
                      </div>

                      {/* Frequency */}
                      <div>
                        <label className="block text-[11px] font-semibold text-surface-400 uppercase mb-1">
                          Frequency
                        </label>
                        <select
                          value={planFrequency}
                          onChange={e => setPlanFrequency(e.target.value as any)}
                          className="w-full bg-surface-900 border border-surface-750 rounded-lg px-2.5 py-1.5 text-xs text-surface-100 focus:outline-none focus:border-emerald-500"
                        >
                          <option value="monthly">Monthly</option>
                          <option value="biweekly">Every 2 Weeks</option>
                          <option value="weekly">Weekly</option>
                        </select>
                      </div>
                    </div>

                    {/* Live Calculated Schedule Preview */}
                    {calculatedSchedule && calculatedSchedule.schedule.length > 0 && (
                      <div className="bg-surface-900/90 rounded-lg p-2.5 border border-surface-800 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-surface-300 pb-1 border-b border-surface-800">
                          <span className="flex items-center gap-1 text-emerald-400">
                            <Clock className="w-3 h-3" /> Scheduled Breakdown:
                          </span>
                          <span className="font-mono text-emerald-300">
                            ${calculatedSchedule.installmentAmount.toFixed(2)} / {planFrequency === 'monthly' ? 'mo' : planFrequency === 'biweekly' ? '2wk' : 'wk'}
                          </span>
                        </div>
                        <div className="space-y-1 max-h-32 overflow-y-auto custom-scrollbar">
                          {calculatedSchedule.schedule.map((step: any, sIdx: number) => (
                            <div key={sIdx} className="flex items-center justify-between text-[11px] text-surface-400 font-mono">
                              <span className="flex items-center gap-1.5">
                                <span className={`w-1.5 h-1.5 rounded-full ${step.number === 1 && calculatedSchedule.depositAmount > 0 ? 'bg-amber-400' : 'bg-emerald-400'}`}></span>
                                {step.label}
                                <span className="text-[10px] text-surface-500">({step.dueDate})</span>
                              </span>
                              <span className="font-bold text-surface-200">${step.amount.toFixed(2)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Inventory Product Catalog (Col-span 5) */}
            <div className="lg:col-span-5 bg-surface-950/50 p-4 rounded-2xl border border-surface-800 flex flex-col h-[50vh] lg:h-[70vh] overflow-hidden">
              <h3 className="text-xs font-bold text-surface-300 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-sky-400" /> Inventory Products
              </h3>

              {/* Search Box */}
              <div className="relative mb-3">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Search className="w-4 h-4 text-surface-500" />
                </span>
                <input
                  type="text"
                  value={productSearch}
                  onChange={e => setProductSearch(e.target.value)}
                  placeholder="Search products by name or SKU..."
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-9 pr-3 py-2 text-xs text-surface-100 placeholder-surface-600 focus:outline-none focus:border-sky-500"
                />
              </div>

              {/* Product List */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                {products.filter(p => 
                  p.name?.toLowerCase().includes(productSearch.toLowerCase()) ||
                  p.sku?.toLowerCase().includes(productSearch.toLowerCase()) ||
                  p.category?.toLowerCase().includes(productSearch.toLowerCase())
                ).length === 0 ? (
                  <div className="text-center py-8 text-surface-500 text-xs">
                    No products found.
                  </div>
                ) : (
                  products.filter(p => 
                    p.name?.toLowerCase().includes(productSearch.toLowerCase()) ||
                    p.sku?.toLowerCase().includes(productSearch.toLowerCase()) ||
                    p.category?.toLowerCase().includes(productSearch.toLowerCase())
                  ).map(prod => {
                    const prodOptions = getProductOptions(prod);
                    const hasOptions = prodOptions.length > 0;
                    const isExpanded = expandedProductId === prod.id;
                    const selectedCount = prodOptions.filter((mod: any, idx: number) => {
                      const optKey = mod.id || mod.name || `mod-${idx}`;
                      return !!selectedAddons[optKey];
                    }).length;
                    const selectedAddonSum = prodOptions.reduce((sum: number, mod: any, idx: number) => {
                      const optKey = mod.id || mod.name || `mod-${idx}`;
                      return selectedAddons[optKey] ? sum + Number(mod.price || 0) : sum;
                    }, 0);
                    const totalPackagePrice = Number(prod.price || 0) + selectedAddonSum;

                    return (
                      <div key={prod.id} className="flex flex-col p-2.5 rounded-xl bg-surface-900 border border-surface-850 hover:border-surface-700 transition-colors">
                        <div className="flex items-center justify-between gap-3 w-full">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {prod.imageUrl ? (
                              <img
                                src={prod.imageUrl}
                                alt={prod.name}
                                className="w-9 h-9 object-cover rounded-lg bg-surface-950 shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-surface-950 border border-surface-850 flex items-center justify-center shrink-0">
                                <ImageIcon className="w-4 h-4 text-surface-600" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-surface-100 truncate">{prod.name}</p>
                              <p className="text-[10px] text-surface-400">
                                ${(prod.price || 0).toFixed(2)} • Stock: <span className={prod.stock <= 5 ? "text-amber-500 font-bold" : "text-surface-400"}>{prod.stock}</span>
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleProductAddClick(prod)}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition-all shrink-0 cursor-pointer border-none ${
                              isExpanded
                                ? 'text-amber-400 bg-amber-500/10 hover:bg-amber-500/20'
                                : 'text-sky-400 hover:text-sky-300 bg-sky-500/10 hover:bg-sky-500/20'
                            }`}
                          >
                            {hasOptions ? (isExpanded ? '▴ Close' : '＋ Options') : '＋ Add'}
                          </button>
                        </div>

                        {/* Optional Sub-Items / Add-ons Checklist */}
                        {isExpanded && hasOptions && (
                          <div className="mt-3 pt-3 border-t border-surface-800 space-y-2">
                            <div className="flex items-center justify-between">
                              <p className="text-[10px] font-bold text-surface-400 uppercase tracking-wider">
                                Select Add-ons / Modules:
                              </p>
                              <div className="flex items-center gap-2 text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const allChecked: Record<string, boolean> = {};
                                    prodOptions.forEach((mod: any, idx: number) => {
                                      const key = mod.id || mod.name || `mod-${idx}`;
                                      allChecked[key] = true;
                                    });
                                    setSelectedAddons(allChecked);
                                  }}
                                  className="text-sky-400 hover:text-sky-300 bg-transparent border-none cursor-pointer p-0 font-medium"
                                >
                                  Select All
                                </button>
                                <span className="text-surface-600">•</span>
                                <button
                                  type="button"
                                  onClick={() => setSelectedAddons({})}
                                  className="text-surface-400 hover:text-surface-300 bg-transparent border-none cursor-pointer p-0 font-medium"
                                >
                                  Clear
                                </button>
                              </div>
                            </div>

                            <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-1">
                              {prodOptions.map((mod: any, idx: number) => {
                                const optKey = mod.id || mod.name || `mod-${idx}`;
                                return (
                                  <label key={optKey} className="flex items-center justify-between text-[11px] text-surface-300 hover:text-surface-200 cursor-pointer select-none py-0.5">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <input
                                        type="checkbox"
                                        checked={!!selectedAddons[optKey]}
                                        onChange={(e) => {
                                          setSelectedAddons(prev => ({
                                            ...prev,
                                            [optKey]: e.target.checked
                                          }));
                                        }}
                                        className="rounded border-surface-800 bg-surface-950 text-sky-500 focus:ring-0 w-3.5 h-3.5 shrink-0"
                                      />
                                      <span className="text-surface-300 text-xs select-none truncate" title={mod.name}>
                                        {(mod.name || 'Module').replace(/^bcos\s*[-–:]\s*/i, '').replace(/^bcos\s+/i, '').trim()}
                                      </span>
                                    </div>
                                    <span className="text-[10px] text-surface-400 font-mono font-medium shrink-0 ml-2">
                                      +${Number(mod.price || 0).toFixed(2)}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-surface-850">
                              <span className="text-[10px] text-surface-400 font-mono">
                                Total: <strong className="text-emerald-400 font-bold">${totalPackagePrice.toFixed(2)}</strong>
                                {selectedCount > 0 && <span className="text-surface-500 ml-1">({selectedCount} addon{selectedCount > 1 ? 's' : ''})</span>}
                              </span>

                              <div className="flex items-center gap-1.5 ml-auto">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setExpandedProductId(null);
                                    setSelectedAddons({});
                                  }}
                                  className="px-2 py-1 text-[9px] font-bold text-surface-400 hover:text-surface-300 bg-surface-800 hover:bg-surface-750 rounded-md cursor-pointer border-none"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleAddProductWithOptions(prod, []);
                                    setExpandedProductId(null);
                                    setSelectedAddons({});
                                  }}
                                  className="px-2 py-1 text-[9px] font-bold text-surface-300 hover:text-white bg-surface-800 hover:bg-surface-700 rounded-md cursor-pointer border-none"
                                  title="Add base item only without add-ons"
                                >
                                  Base Only
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const chosenAddons = prodOptions.filter((mod: any, idx: number) => {
                                      const key = mod.id || mod.name || `mod-${idx}`;
                                      return selectedAddons[key];
                                    });
                                    handleAddProductWithOptions(prod, chosenAddons);
                                    setExpandedProductId(null);
                                    setSelectedAddons({});
                                  }}
                                  className="px-2.5 py-1 text-[9px] font-bold text-white bg-sky-600 hover:bg-sky-500 rounded-md cursor-pointer border-none shadow-sm flex items-center gap-1"
                                >
                                  Confirm & Add (${totalPackagePrice.toFixed(2)})
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Audit Trail & Sent Transmission History */}
          {editingInvoice && (
            <div className="bg-surface-950/70 rounded-xl border border-surface-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-surface-300 uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-4 h-4 text-sky-400" /> Transmission History & Audit Record
                </h4>
                <span className="text-[11px] font-mono text-surface-400">
                  Total Dispatches: {(editingInvoice.history || []).filter((h: any) => h.action === 'sent').length}
                </span>
              </div>

              {(!editingInvoice.history || editingInvoice.history.length === 0) ? (
                <p className="text-xs text-surface-500 italic">No transmissions recorded yet. Document is currently a draft.</p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar">
                  {editingInvoice.history.map((entry: any, i: number) => (
                    <div key={i} className="flex items-center justify-between text-xs py-1.5 px-3 rounded-lg bg-surface-900 border border-surface-800">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${entry.action === 'sent' ? 'bg-sky-400 animate-pulse' : 'bg-surface-500'}`} />
                        <span className="font-semibold text-surface-200">
                          {entry.action === 'sent' ? '✉️ Sent to Client' : '📝 Draft Saved'}
                        </span>
                        {entry.recipient && (
                          <span className="text-surface-400 font-mono text-[11px]">→ {entry.recipient}</span>
                        )}
                        {entry.channel && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] uppercase font-bold bg-sky-500/10 text-sky-300 border border-sky-500/20">
                            {entry.channel}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-surface-400">
                        {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Action Buttons: Cancel, Save Draft, Send to Client */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-surface-800">
            <div className="flex items-center gap-2 text-xs text-surface-400">
              <History className="w-4 h-4 text-surface-500" />
              <span>Status: <strong className="text-surface-200 uppercase">{editingInvoice?.status || 'Draft'}</strong></span>
              {editingInvoice?.history && editingInvoice.history.length > 0 && (
                <span className="text-surface-500">• {editingInvoice.history.filter((h: any) => h.action === 'sent').length} send(s) logged</span>
              )}
            </div>

            <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-surface-700 text-surface-300 hover:bg-surface-800 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSave(false)}
                className="px-5 py-2.5 rounded-xl bg-surface-800 hover:bg-surface-750 text-surface-100 font-bold text-xs sm:text-sm transition-colors border border-surface-700 cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : 'Save Draft'}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSave(true)}
                className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs sm:text-sm transition-all shadow-lg shadow-sky-900/30 border-none cursor-pointer flex items-center gap-2 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{isSubmitting ? 'Sending...' : 'Send to Client'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
