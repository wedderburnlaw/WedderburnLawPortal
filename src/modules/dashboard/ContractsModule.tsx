import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  collection, query, onSnapshot, doc, setDoc, addDoc, serverTimestamp, 
  deleteDoc, updateDoc, arrayUnion 
} from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { 
  Scale, Plus, Search, Mail, Send, CheckCircle2, Clock, Edit2, 
  FileText, Copy, ExternalLink, Trash2, Eye, ShieldCheck, 
  RotateCcw, Sparkles, Filter, AlertCircle, X, Check, ArrowRight,
  FileSpreadsheet, DollarSign, Building2, User
} from 'lucide-react';
import { LEGAL_TEMPLATES, extractPlaceholders, populateTemplate, LegalTemplate } from '../../data/legalTemplates';
import { ContractsStatsView } from '../../views/dashboard/contracts/ContractsStatsView';

export interface ContractRecord {
  id: string;
  contractNumber: string;
  title: string;
  templateId?: string;
  category: string;
  content: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  customerId?: string;
  invoiceId?: string;
  invoiceReference?: string;
  invoiceAmount?: number;
  status: 'draft' | 'pending_signature' | 'signed' | 'cancelled';
  createdAt: any;
  updatedAt?: any;
  lastSentAt?: any;
  signedAt?: any;
  signerName?: string;
  signerTitle?: string;
  signerIp?: string;
  signatureDataUrl?: string;
  history?: Array<{
    action: string;
    timestamp: string;
    recipient?: string;
    channel?: string;
    notes?: string;
  }>;
}

export interface CustomerOption {
  id: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  title?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
}

export interface InvoiceOption {
  id: string;
  invoiceNumber: string;
  type: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  totalAmount: number;
  depositAmount?: number;
  discountAmount?: number;
  dueDate?: string;
  status: string;
  items: Array<{ description: string; quantity: number; unitPrice: number; total: number }>;
  notes?: string;
  contractId?: string;
  contractNumber?: string;
}

export interface ContractsModuleProps {
  adminEmail?: string;
  initialPreset?: {
    templateId?: string;
    clientName?: string;
    clientEmail?: string;
    clientPhone?: string;
    clientCompany?: string;
    clientTitle?: string;
    customerId?: string;
    invoiceId?: string;
    invoiceNumber?: string;
    autoOpen?: boolean;
  };
  onClosePreset?: () => void;
}

export function ContractsModule({ adminEmail, initialPreset, onClosePreset }: ContractsModuleProps) {
  const [contracts, setContracts] = useState<ContractRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Customer options loaded from CRM and invoices
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const customerDropdownRef = useRef<HTMLDivElement>(null);

  // Invoices loaded from Firestore for direct contract linking
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [isInvoiceDropdownOpen, setIsInvoiceDropdownOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const invoiceDropdownRef = useRef<HTMLDivElement>(null);

  // Modal State for New / Edit Contract
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<ContractRecord | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(initialPreset?.templateId || 'bcos_turnkey_package');
  const [contractTitle, setContractTitle] = useState('');
  const [clientName, setClientName] = useState(initialPreset?.clientName || '');
  const [clientEmail, setClientEmail] = useState(initialPreset?.clientEmail || '');
  const [clientPhone, setClientPhone] = useState(initialPreset?.clientPhone || '');
  const [clientCompany, setClientCompany] = useState(initialPreset?.clientCompany || '');
  const [clientTitle, setClientTitle] = useState(initialPreset?.clientTitle || '');
  const [customerId, setCustomerId] = useState(initialPreset?.customerId || '');
  const [invoiceReference, setInvoiceReference] = useState(initialPreset?.invoiceNumber || '');
  const [documentContent, setDocumentContent] = useState('');
  const [placeholderValues, setPlaceholderValues] = useState<Record<string, string>>({});
  const [previewMode, setPreviewMode] = useState<'edit' | 'preview'>('edit');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auto-open modal if initialPreset is provided
  useEffect(() => {
    if (initialPreset?.autoOpen) {
      const templateToUse = initialPreset.templateId || 'bcos_turnkey_package';
      setSelectedTemplateId(templateToUse);
      if (initialPreset.clientName) setClientName(initialPreset.clientName);
      if (initialPreset.clientEmail) setClientEmail(initialPreset.clientEmail);
      if (initialPreset.clientPhone) setClientPhone(initialPreset.clientPhone);
      if (initialPreset.clientCompany) setClientCompany(initialPreset.clientCompany);
      if (initialPreset.clientTitle) setClientTitle(initialPreset.clientTitle);
      if (initialPreset.customerId) setCustomerId(initialPreset.customerId);
      if (initialPreset.invoiceId) setSelectedInvoiceId(initialPreset.invoiceId);
      if (initialPreset.invoiceNumber) setInvoiceReference(initialPreset.invoiceNumber);
      
      const tmpl = LEGAL_TEMPLATES.find(t => t.id === templateToUse) || LEGAL_TEMPLATES[1];
      if (tmpl) {
        setContractTitle(tmpl.title);
        const todayStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        const initPlaceholders: Record<string, string> = {
          'Date': todayStr,
          'Effective Date': todayStr,
          'Reference Number': initialPreset.invoiceNumber || Math.floor(1000 + Math.random() * 9000).toString(),
          'Client Name': initialPreset.clientName || '[Client Name]',
          'Client Company Name': initialPreset.clientCompany || initialPreset.clientName || '[Client Company Name]',
          'Client Title': initialPreset.clientTitle || 'Authorized Representative',
          'Signer Title': initialPreset.clientTitle || 'Authorized Representative',
          'Client Email': initialPreset.clientEmail || '',
          'Client Phone': initialPreset.clientPhone || '',
          'Project Name': 'Business Core OS Turnkey Deployment',
          'Total Amount': '1,995.00',
          'Total Fee': '1,995.00',
          'Discount Amount': '500.00',
          'Discount Reason': 'Turnkey Launch Bundle Promotion',
          'Final Fee': '1,495.00',
          'Deposit Amount': '747.50',
          'Milestone 4 Payment Amount': '747.50',
          'Launch Target Date': new Date(Date.now() + 21 * 86400000).toLocaleDateString()
        };
        setPlaceholderValues(initPlaceholders);
        setDocumentContent(populateTemplate(tmpl.content, initPlaceholders));
      }
      setIsModalOpen(true);
    }
  }, [initialPreset]);

  // Send Modal State
  const [sendModalDoc, setSendModalDoc] = useState<ContractRecord | null>(null);
  const [sendEmail, setSendEmail] = useState(true);
  const [sendSms, setSendSms] = useState(true);
  const [sendNote, setSendNote] = useState('');
  const [isSending, setIsSending] = useState(false);

  // History / Audit Modal State
  const [auditDoc, setAuditDoc] = useState<ContractRecord | null>(null);

  // Copied feedback toast
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (customerDropdownRef.current && !customerDropdownRef.current.contains(e.target as Node)) {
        setIsCustomerDropdownOpen(false);
      }
      if (invoiceDropdownRef.current && !invoiceDropdownRef.current.contains(e.target as Node)) {
        setIsInvoiceDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Listen to contracts in real-time
  useEffect(() => {
    const q = query(collection(db, 'contracts'));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ContractRecord));
      list.sort((a, b) => {
        const timeA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
        const timeB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
        return timeB - timeA;
      });
      setContracts(list);
      setLoading(false);
    }, (err) => {
      console.error('Error fetching contracts:', err);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  // Load CRM Customers and full Invoice List
  useEffect(() => {
    const unsubCrm = onSnapshot(collection(db, 'pos_customers'), (snapshot) => {
      const list: CustomerOption[] = [];
      snapshot.forEach(d => {
        const data = d.data();
        const name = `${data.firstName || ''} ${data.lastName || ''}`.trim() || data.businessName || data.company || 'Customer';
        const email = (data.email || '').toLowerCase().trim();
        if (email) {
          list.push({
            id: d.id,
            name,
            email,
            phone: data.phone || '',
            company: data.company || data.businessName || '',
            title: data.title || '',
            address: data.address || '',
            city: data.city || '',
            state: data.state || '',
            zip: data.zip || ''
          });
        }
      });

      // Also listen to invoices
      const unsubInv = onSnapshot(collection(db, 'invoices'), (invSnap) => {
        const invList: InvoiceOption[] = [];
        invSnap.forEach(d => {
          const invData = d.data();
          const email = (invData.clientEmail || '').toLowerCase().trim();
          
          invList.push({
            id: d.id,
            invoiceNumber: invData.invoiceNumber || d.id,
            type: invData.type || 'invoice',
            clientName: invData.clientName || 'Invoiced Client',
            clientEmail: email,
            clientPhone: invData.clientPhone || '',
            totalAmount: Number(invData.totalAmount || invData.total || 0),
            depositAmount: invData.depositAmount !== undefined ? Number(invData.depositAmount) : undefined,
            discountAmount: invData.discountAmount !== undefined ? Number(invData.discountAmount) : undefined,
            dueDate: invData.dueDate || '',
            status: invData.status || 'draft',
            items: Array.isArray(invData.items) ? invData.items : [],
            notes: invData.notes || '',
            contractId: invData.contractId,
            contractNumber: invData.contractNumber
          });

          if (email && !list.some(c => c.email === email)) {
            list.push({
              id: `inv-${d.id}`,
              name: invData.clientName || 'Invoiced Client',
              email,
              phone: invData.clientPhone || ''
            });
          }
        });

        // Also fetch pos_orders to discover any orders whose customers are not in pos_customers
        onSnapshot(collection(db, 'pos_orders'), (orderSnap) => {
          orderSnap.forEach(od => {
            const oData = od.data();
            const oEmail = (oData.customerEmail || oData.email || '').toLowerCase().trim();
            const oName = oData.customerName || `${oData.customerFirstName || ''} ${oData.customerLastName || ''}`.trim() || 'Store Customer';
            if (oEmail && !list.some(c => c.email === oEmail)) {
              list.push({
                id: `ord-${od.id}`,
                name: oName,
                email: oEmail,
                phone: oData.customerPhone || ''
              });
            }
          });
          list.sort((a, b) => a.name.localeCompare(b.name));
          setCustomers([...list]);
        }, (err) => {
          console.warn('ContractsModule pos_orders listener notice:', err.message);
        });

        invList.sort((a, b) => b.invoiceNumber.localeCompare(a.invoiceNumber));
        setInvoices(invList);
        setCustomers([...list]);
      }, (err) => {
        console.warn('ContractsModule invoices listener notice:', err.message);
      });

      return () => unsubInv();
    }, (err) => {
      console.warn('ContractsModule customers listener notice:', err.message);
    });

    return () => unsubCrm();
  }, []);

  // Handle template selection change in modal
  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tmpl = LEGAL_TEMPLATES.find(t => t.id === templateId);
    if (!tmpl) return;

    setContractTitle(tmpl.title);

    const todayStr = new Date().toLocaleDateString('en-US', { 
      year: 'numeric', month: 'long', day: 'numeric' 
    });
    const refNum = invoiceReference || Math.floor(1000 + Math.random() * 9000).toString();

    const initialValues: Record<string, string> = {
      'Date': todayStr,
      'Effective Date': todayStr,
      'Reference Number': refNum,
      'Client Name': clientName || '[Client Name]',
      'Client Company Name': clientCompany || clientName || '[Client Company Name]',
      'Client Title': clientTitle || 'Authorized Representative',
      'Signer Title': clientTitle || 'Authorized Representative',
      'Project Name': 'Business Core OS Deployment',
      'Total Amount': '1,995.00',
      'Total Fee': '1,995.00',
      'Discount Amount': '500.00',
      'Discount Reason': 'Turnkey Launch Bundle Promotion',
      'Final Fee': '1,495.00',
      'Deposit Amount': '747.50',
      'Milestone 4 Payment Amount': '747.50',
      'Launch Target Date': new Date(Date.now() + 21 * 86400000).toLocaleDateString()
    };

    setPlaceholderValues(prev => ({ ...initialValues, ...prev }));
    setDocumentContent(populateTemplate(tmpl.content, { ...initialValues, ...placeholderValues }));
  };

  // Connect & Auto-Populate Pluggable Information from Invoice & CRM
  const handleSelectInvoice = (inv: InvoiceOption) => {
    setSelectedInvoiceId(inv.id);
    setInvoiceReference(inv.invoiceNumber);
    setInvoiceSearch(`${inv.invoiceNumber} - ${inv.clientName} ($${inv.totalAmount.toFixed(2)})`);
    setIsInvoiceDropdownOpen(false);

    // Populate client contact info from invoice
    setClientName(inv.clientName);
    setClientEmail(inv.clientEmail);
    if (inv.clientPhone) setClientPhone(inv.clientPhone);

    // Cross-match customer in CRM to get corporate / address details
    const matchingCust = customers.find(c => c.email.toLowerCase() === inv.clientEmail.toLowerCase());
    if (matchingCust) {
      setCustomerId(matchingCust.id);
      if (matchingCust.company) setClientCompany(matchingCust.company);
      if (matchingCust.title) setClientTitle(matchingCust.title);
    }

    // Format financial values
    const totalFormatted = inv.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const depositCalc = inv.depositAmount !== undefined && inv.depositAmount > 0 
      ? inv.depositAmount 
      : (inv.totalAmount * 0.5);
    const depositFormatted = depositCalc.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const milestone4Calc = Math.max(0, inv.totalAmount - depositCalc);
    const milestone4Formatted = milestone4Calc.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const discountFormatted = (inv.discountAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    // Format project deliverables from invoice items
    const lineItemsSummary = inv.items && inv.items.length > 0
      ? inv.items.map(it => `*   **${it.description}:** Qty: ${it.quantity}, $${Number(it.unitPrice || 0).toFixed(2)}`).join('\n')
      : 'Business Core OS Foundational Deployment & Operational Modules';

    const projectName = (inv.items && inv.items[0]?.description) || 'Business Core OS Deployment';
    const todayStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const targetDate = inv.dueDate || new Date(Date.now() + 21 * 86400000).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    const newPlaceholders: Record<string, string> = {
      'Date': todayStr,
      'Effective Date': todayStr,
      'Reference Number': inv.invoiceNumber,
      'Client Name': inv.clientName,
      'Client Company Name': matchingCust?.company || inv.clientName,
      'Client Title': matchingCust?.title || 'Authorized Representative',
      'Signer Title': matchingCust?.title || 'Authorized Representative',
      'Client Address': matchingCust?.address || '',
      'Client City': matchingCust?.city || '',
      'Client State': matchingCust?.state || '',
      'Client Zip': matchingCust?.zip || '',
      'Project Name': projectName,
      'Total Amount': totalFormatted,
      'Total Fee': totalFormatted,
      'Discount Amount': discountFormatted,
      'Discount Reason': inv.notes || 'Turnkey Launch Bundle Promotion',
      'Final Fee': totalFormatted,
      'Deposit Amount': depositFormatted,
      'Milestone 4 Payment Amount': milestone4Formatted,
      'Launch Target Date': targetDate,
      'Included Modules & Deliverables': lineItemsSummary,
      'List of Features': lineItemsSummary
    };

    setPlaceholderValues(prev => ({ ...prev, ...newPlaceholders }));

    const tmpl = LEGAL_TEMPLATES.find(t => t.id === selectedTemplateId) || LEGAL_TEMPLATES[1];
    if (tmpl) {
      setDocumentContent(populateTemplate(tmpl.content, newPlaceholders));
    }
  };

  // Open modal to create new contract
  const handleOpenCreateModal = () => {
    setEditingContract(null);
    setClientName('');
    setClientEmail('');
    setClientPhone('');
    setClientCompany('');
    setClientTitle('');
    setCustomerId('');
    setInvoiceReference('');
    setSelectedInvoiceId('');
    setCustomerSearch('');
    setInvoiceSearch('');
    setPreviewMode('edit');
    handleSelectTemplate(selectedTemplateId || '2_Master_Service_Agreement');
    setIsModalOpen(true);
  };

  // Open modal to edit existing contract
  const handleOpenEditModal = (c: ContractRecord) => {
    setEditingContract(c);
    setSelectedTemplateId(c.templateId || '');
    setContractTitle(c.title);
    setClientName(c.clientName);
    setClientEmail(c.clientEmail);
    setClientPhone(c.clientPhone || '');
    setCustomerId(c.customerId || '');
    setSelectedInvoiceId(c.invoiceId || '');
    setInvoiceReference(c.invoiceReference || '');
    setInvoiceSearch(c.invoiceReference ? `Invoice #${c.invoiceReference}` : '');
    setCustomerSearch(c.clientName ? `${c.clientName} (${c.clientEmail})` : '');
    setDocumentContent(c.content);
    setPreviewMode('edit');
    setIsModalOpen(true);
  };

  // Apply placeholders to document
  const handleApplyPlaceholders = () => {
    const tmpl = LEGAL_TEMPLATES.find(t => t.id === selectedTemplateId);
    if (!tmpl) return;
    const populated = populateTemplate(tmpl.content, placeholderValues);
    setDocumentContent(populated);
  };

  // Save contract (as draft or pending)
  const handleSaveContract = async (markPending: boolean = false) => {
    if (!contractTitle.trim()) {
      alert('Please enter an agreement title.');
      return;
    }
    if (!clientName.trim() || !clientEmail.trim()) {
      alert('Please enter both client name and client email.');
      return;
    }
    if (!documentContent.trim()) {
      alert('Document content cannot be empty.');
      return;
    }

    setIsSubmitting(true);
    try {
      const tmpl = LEGAL_TEMPLATES.find(t => t.id === selectedTemplateId);
      const contractNumber = editingContract?.contractNumber || `AGR-${Math.floor(10000 + Math.random() * 90000)}`;
      const status = editingContract ? (markPending ? 'pending_signature' : editingContract.status) : (markPending ? 'pending_signature' : 'draft');
      const nowIso = new Date().toISOString();

      const cleanInvRef = invoiceReference.trim();
      const contractData: any = {
        contractNumber,
        title: contractTitle.trim(),
        templateId: selectedTemplateId || 'custom',
        category: tmpl?.category || 'General',
        content: documentContent,
        clientName: clientName.trim(),
        clientEmail: clientEmail.toLowerCase().trim(),
        clientPhone: clientPhone.trim() || null,
        clientCompany: clientCompany.trim() || null,
        clientTitle: clientTitle.trim() || null,
        customerId: customerId || null,
        invoiceId: selectedInvoiceId || null,
        invoiceReference: cleanInvRef || null,
        status,
        updatedAt: serverTimestamp()
      };

      if (placeholderValues['Total Amount']) {
        const parsedAmt = parseFloat(placeholderValues['Total Amount'].replace(/[^0-9.]/g, ''));
        if (!isNaN(parsedAmt)) contractData.invoiceAmount = parsedAmt;
      }

      let finalContractId = editingContract?.id;

      if (editingContract) {
        await updateDoc(doc(db, 'contracts', editingContract.id), {
          ...contractData,
          history: arrayUnion({
            action: markPending ? 'marked_pending' : 'draft_updated',
            timestamp: nowIso,
            recipient: adminEmail || 'admin',
            channel: 'system',
            notes: `Contract updated by admin`
          })
        });
      } else {
        contractData.createdAt = serverTimestamp();
        contractData.history = [{
          action: 'draft_created',
          timestamp: nowIso,
          recipient: adminEmail || 'admin',
          channel: 'system',
          notes: `Agreement created from template: ${tmpl?.title || 'Custom'}`
        }];
        const newDocRef = await addDoc(collection(db, 'contracts'), contractData);
        finalContractId = newDocRef.id;
      }

      // Bidirectional Synchronization: Link this contract directly into the selected invoice
      try {
        let invToUpdateId = selectedInvoiceId;
        if (!invToUpdateId && cleanInvRef) {
          const matched = invoices.find(inv => inv.invoiceNumber.toLowerCase() === cleanInvRef.toLowerCase());
          if (matched) invToUpdateId = matched.id;
        }

        if (invToUpdateId) {
          await updateDoc(doc(db, 'invoices', invToUpdateId), {
            contractId: finalContractId,
            contractNumber,
            contractStatus: status,
            updatedAt: serverTimestamp()
          });
        }
      } catch (linkErr) {
        console.warn('Could not update invoice with contract reference:', linkErr);
      }

      setIsModalOpen(false);

      // If user chose to send immediately, open send modal
      if (markPending && finalContractId) {
        const fullDoc = { id: finalContractId, ...contractData } as ContractRecord;
        handleOpenSendModal(fullDoc);
      }
    } catch (err: any) {
      console.error('Error saving contract:', err);
      alert('Failed to save agreement: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Send Invitation Modal
  const handleOpenSendModal = (c: ContractRecord) => {
    setSendModalDoc(c);
    setSendEmail(true);
    setSendSms(!!c.clientPhone);
    setSendNote(`Please review and electronically sign this ${c.title}. Let us know if you have any questions.`);
  };

  // Execute Send Invitation API
  const handleExecuteSend = async () => {
    if (!sendModalDoc) return;
    setIsSending(true);

    try {
      const origin = window.location.origin;
      const signingUrl = `${origin}/sign/${sendModalDoc.id}`;

      const res = await fetch('/api/contract-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractId: sendModalDoc.id,
          clientName: sendModalDoc.clientName,
          clientEmail: sendEmail ? sendModalDoc.clientEmail : null,
          clientPhone: sendSms ? sendModalDoc.clientPhone : null,
          contractTitle: sendModalDoc.title,
          signingUrl,
          customMessage: sendNote
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to dispatch contract');
      }

      alert(`Contract signing link successfully dispatched! ${data.emailSent ? 'Email sent.' : ''} ${data.smsSent ? 'SMS sent.' : ''}`);
      setSendModalDoc(null);
    } catch (err: any) {
      console.error('Error sending contract invite:', err);
      alert('Failed to send signing invitation: ' + err.message);
    } finally {
      setIsSending(false);
    }
  };

  // Delete contract
  const handleDeleteContract = async (contractId: string) => {
    if (window.confirm('Are you sure you want to delete this agreement? This action cannot be undone.')) {
      try {
        await deleteDoc(doc(db, 'contracts', contractId));
      } catch (err: any) {
        console.error('Error deleting contract:', err);
        alert('Failed to delete agreement: ' + err.message);
      }
    }
  };

  // Copy Signing Link
  const handleCopySigningLink = (contractId: string) => {
    const url = `${window.location.origin}/sign/${contractId}`;
    navigator.clipboard.writeText(url);
    setCopiedId(contractId);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Filtered contracts
  const filteredContracts = useMemo(() => {
    return contracts.filter(c => {
      const matchesSearch = 
        (c.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.clientName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.clientEmail || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.contractNumber || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.invoiceReference || '').toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCategory = filterCategory === 'all' || c.category === filterCategory;
      const matchesStatus = filterStatus === 'all' || c.status === filterStatus;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [contracts, searchQuery, filterCategory, filterStatus]);

  // Dynamic placeholders in current template
  const currentTmpl = LEGAL_TEMPLATES.find(t => t.id === selectedTemplateId);
  const detectedPlaceholders = useMemo(() => {
    if (!currentTmpl) return [];
    return extractPlaceholders(currentTmpl.content);
  }, [selectedTemplateId, currentTmpl]);

  // Metrics
  const totalCount = contracts.length;
  const pendingCount = contracts.filter(c => c.status === 'pending_signature').length;
  const signedCount = contracts.filter(c => c.status === 'signed').length;
  const draftCount = contracts.filter(c => c.status === 'draft').length;

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-zinc-950 p-3 sm:p-6 md:p-8 pb-32 md:pb-12 custom-scrollbar space-y-5">
      
      {/* Top Banner / Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-zinc-900 border border-zinc-800 p-4 sm:p-6 rounded-2xl shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-2.5 sm:p-3 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20 shrink-0">
            <Scale className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-zinc-100 flex items-center gap-2 flex-wrap">
              <span>Documents Suite</span>
              <span className="text-[10px] sm:text-xs bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-semibold">
                ESIGN & UETA Valid
              </span>
            </h1>
            <p className="text-zinc-400 text-xs sm:text-sm mt-0.5">
              Draft, customize, dispatch, and electronically execute binding documents across 15 master legal templates.
            </p>
          </div>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider transition shadow-lg shadow-amber-500/10 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> Create Document
        </button>
      </div>

      {/* Decoupled Sovereign Visual Component: ContractsStatsView (protected from upstream overwrites) */}
      <ContractsStatsView
        totalCount={totalCount}
        pendingCount={pendingCount}
        signedCount={signedCount}
        draftCount={draftCount}
      />

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-zinc-900/60 border border-zinc-800 p-3 rounded-xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by client, title, ref #, or email..."
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-amber-500 transition"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full sm:w-auto bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 sm:px-3 py-2 text-xs text-zinc-300 focus:outline-none focus:border-amber-500 truncate"
          >
            <option value="all">All Statuses</option>
            <option value="pending_signature">Pending Signature</option>
            <option value="signed">Signed & Executed</option>
            <option value="draft">Draft</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="w-full sm:w-auto bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 sm:px-3 py-2 text-xs text-zinc-300 focus:outline-none focus:border-amber-500 truncate"
          >
            <option value="all">All Categories</option>
            <option value="Core Agreements">Core Agreements</option>
            <option value="Policies">Policies</option>
            <option value="Support & Retainers">Support & Retainers</option>
            <option value="Project Management">Project Management</option>
            <option value="Internal Governance">Internal Governance</option>
            <option value="Operations">Operations</option>
          </select>
        </div>
      </div>

      {/* Document Records List */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="p-12 text-center text-zinc-500">
            <div className="w-8 h-8 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs">Loading agreements...</p>
          </div>
        ) : filteredContracts.length === 0 ? (
          <div className="p-12 text-center">
            <Scale className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-zinc-200">No agreements found</h3>
            <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
              {searchQuery || filterStatus !== 'all' || filterCategory !== 'all'
                ? 'Try adjusting your search query or filters.'
                : 'Click "Create Agreement" to generate and dispatch your first client agreement.'}
            </p>
          </div>
        ) : (
          <div>
            {/* Mobile Cards List (< md) */}
            <div className="block md:hidden divide-y divide-zinc-800">
              {filteredContracts.map((c) => {
                const isSigned = c.status === 'signed';
                const isPending = c.status === 'pending_signature';

                return (
                  <div key={`m-doc-${c.id}`} className="p-4 space-y-3 bg-zinc-900 hover:bg-zinc-850/60 transition">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap mb-1">
                          <span className="font-mono text-xs font-bold text-zinc-300">
                            #{c.contractNumber || c.id.slice(0, 8)}
                          </span>
                          <span className="text-[10px] font-semibold text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded">
                            {c.category}
                          </span>
                        </div>
                        <h2 className="text-sm font-bold text-zinc-100 break-words">
                          {c.title}
                        </h2>
                      </div>
                      <div>
                        {isSigned ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30 whitespace-nowrap">
                            <CheckCircle2 className="w-3 h-3" /> Executed
                          </span>
                        ) : isPending ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30 whitespace-nowrap">
                            <Clock className="w-3 h-3" /> Awaiting
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded-full whitespace-nowrap">
                            Draft
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-zinc-400 space-y-1 bg-zinc-950/60 p-2.5 rounded-xl border border-zinc-800/70">
                      <p className="truncate">
                        <strong className="text-zinc-200">{c.clientName}</strong> &bull; {c.clientEmail}
                      </p>
                      {c.invoiceReference && (
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <span className="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                            Invoice #{c.invoiceReference}
                          </span>
                          {c.invoiceAmount && (
                            <span className="text-[10px] font-mono text-zinc-300 font-bold">
                              ${c.invoiceAmount.toFixed(2)}
                            </span>
                          )}
                        </div>
                      )}
                      {c.signedAt ? (
                        <p className="text-[11px] text-emerald-400">
                          Signed on {c.signedAt.toDate ? c.signedAt.toDate().toLocaleDateString() : new Date().toLocaleDateString()}
                        </p>
                      ) : c.lastSentAt ? (
                        <p className="text-[11px] text-zinc-500">
                          Sent on {new Date(c.lastSentAt).toLocaleDateString()}
                        </p>
                      ) : null}
                    </div>

                    {/* Touch-Friendly Mobile Action Bar */}
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-zinc-800/70">
                      <button
                        type="button"
                        onClick={() => handleCopySigningLink(c.id)}
                        className="py-2 px-2.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 rounded-xl text-xs font-semibold border border-zinc-700 flex items-center justify-center gap-1.5"
                      >
                        {copiedId === c.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>

                      <a
                        href={`/sign/${c.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-2.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 rounded-xl text-xs font-semibold border border-zinc-700 flex items-center justify-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{isSigned ? 'View Executed' : 'Sign Page'}</span>
                      </a>

                      {!isSigned && (
                        <button
                          type="button"
                          onClick={() => handleOpenSendModal(c)}
                          className="py-2 px-2.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 rounded-xl text-xs font-semibold border border-amber-500/30 flex items-center justify-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5 text-amber-400" />
                          <span>Send Invite</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setAuditDoc(c)}
                        className="py-2 px-2.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 rounded-xl text-xs font-semibold border border-zinc-700 flex items-center justify-center gap-1.5"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Audit Log</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(c)}
                        className="py-2 px-2.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 rounded-xl text-xs font-semibold border border-zinc-700 flex items-center justify-center gap-1.5"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-amber-400" />
                        <span>Edit Doc</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteContract(c.id)}
                        className="py-2 px-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-xl text-xs font-semibold border border-rose-500/30 flex items-center justify-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (Hidden on < md) */}
            <div className="hidden md:block divide-y divide-zinc-800">
              {filteredContracts.map((c) => {
                const isSigned = c.status === 'signed';
                const isPending = c.status === 'pending_signature';

                return (
                  <div key={c.id} className="p-4 sm:p-5 hover:bg-zinc-800/40 transition flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    
                    {/* Left: Document Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="font-mono text-xs font-bold text-zinc-400">
                          #{c.contractNumber || c.id.slice(0, 8)}
                        </span>
                        <span className="text-zinc-600">&bull;</span>
                        <span className="text-[11px] font-semibold text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded">
                          {c.category}
                        </span>
                        {c.invoiceReference && (
                          <span className="text-[11px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                            Invoice #{c.invoiceReference}
                          </span>
                        )}
                        
                        {/* Status Badges */}
                        {isSigned ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" /> Executed
                          </span>
                        ) : isPending ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/30">
                            <Clock className="w-3 h-3" /> Awaiting Signature
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-400 bg-zinc-800 px-2.5 py-0.5 rounded-full">
                            Draft
                          </span>
                        )}
                      </div>

                      <h2 className="text-base font-bold text-zinc-100 truncate">
                        {c.title}
                      </h2>

                      <div className="flex items-center gap-4 text-xs text-zinc-400 mt-1 flex-wrap">
                        <span>Client: <strong className="text-zinc-200">{c.clientName}</strong> ({c.clientEmail})</span>
                        {c.signedAt && (
                          <span className="text-emerald-400">
                            Signed by {c.signerName} on {c.signedAt.toDate ? c.signedAt.toDate().toLocaleDateString() : new Date().toLocaleDateString()}
                          </span>
                        )}
                        {c.lastSentAt && !c.signedAt && (
                          <span className="text-zinc-500">
                            Last sent: {new Date(c.lastSentAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-end border-t md:border-t-0 pt-3 md:pt-0 border-zinc-800">
                      
                      {/* Copy Signing Link */}
                      <button
                        onClick={() => handleCopySigningLink(c.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-xs font-semibold border border-zinc-700 transition"
                        title="Copy public signing URL"
                      >
                        {copiedId === c.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-400">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>

                      {/* View / Sign Public Link */}
                      <a
                        href={`/sign/${c.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-xs font-semibold border border-zinc-700 transition"
                        title="Open signing document page"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{isSigned ? 'View Executed' : 'Sign Page'}</span>
                      </a>

                      {!isSigned && (
                        <button
                          onClick={() => handleOpenSendModal(c)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-lg text-xs font-semibold border border-amber-500/30 transition"
                          title="Dispatch email/SMS invitation"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send Invite</span>
                        </button>
                      )}

                      {/* Audit Log / History */}
                      <button
                        onClick={() => setAuditDoc(c)}
                        className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200 rounded-lg text-xs transition"
                        title="View audit history"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {/* Edit Document */}
                      <button
                        onClick={() => handleOpenEditModal(c)}
                        className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200 rounded-lg text-xs transition"
                        title="Edit agreement"
                      >
                        <FileText className="w-4 h-4" />
                      </button>

                      {/* Delete */}
                      <button
                        onClick={() => handleDeleteContract(c.id)}
                        className="p-1.5 bg-zinc-800 hover:bg-rose-950/40 text-zinc-500 hover:text-rose-400 rounded-lg text-xs transition"
                        title="Delete agreement"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                    </div>

                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* CREATE / EDIT CONTRACT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-5xl rounded-2xl shadow-2xl flex flex-col max-h-[96vh] sm:max-h-[92vh] overflow-hidden my-auto">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 border-b border-zinc-800 bg-zinc-950/60">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500/10 text-amber-400 rounded-lg">
                  <Scale className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-zinc-100">
                    {editingContract ? 'Edit Agreement' : 'Create & Dispatch Agreement'}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Auto-fill from 15 master templates and send for binding digital signature.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-zinc-200 rounded-lg hover:bg-zinc-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4 sm:space-y-6 custom-scrollbar">
              
              {/* Row 1: Legal Template & Invoice Auto-Populate Picker */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Template Selector */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                    Select Legal Template <span className="text-amber-500">*</span>
                  </label>
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => handleSelectTemplate(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                  >
                    {LEGAL_TEMPLATES.map((tmpl) => (
                      <option key={tmpl.id} value={tmpl.id}>
                        [{tmpl.category}] {tmpl.title}
                      </option>
                    ))}
                  </select>
                  {currentTmpl?.description && (
                    <p className="text-[11px] text-zinc-500 mt-1 italic">
                      {currentTmpl.description}
                    </p>
                  )}
                </div>

                {/* Direct Invoice Linker & Auto-Fill */}
                <div className="relative" ref={invoiceDropdownRef}>
                  <label className="block text-xs font-bold uppercase tracking-wider text-amber-400 mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      Link Invoice (Auto-Fills All Amounts & Scope)
                    </span>
                    {selectedInvoiceId && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedInvoiceId('');
                          setInvoiceReference('');
                          setInvoiceSearch('');
                        }}
                        className="text-[10px] text-zinc-400 hover:text-rose-400 lowercase"
                      >
                        clear link
                      </button>
                    )}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search invoice by #INV, client, or amount..."
                      value={invoiceSearch}
                      onFocus={() => setIsInvoiceDropdownOpen(true)}
                      onChange={(e) => {
                        setInvoiceSearch(e.target.value);
                        setIsInvoiceDropdownOpen(true);
                      }}
                      className="w-full bg-zinc-950 border border-amber-500/30 rounded-xl px-4 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                    />
                    <Search className="w-3.5 h-3.5 text-amber-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {isInvoiceDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-zinc-950 border border-zinc-800 rounded-xl max-h-64 overflow-y-auto shadow-2xl z-30 divide-y divide-zinc-800/60 custom-scrollbar">
                      {invoices
                        .filter(inv => {
                          if (!invoiceSearch.trim()) {
                            // If a client email is set, show their invoices first
                            return clientEmail ? inv.clientEmail.toLowerCase() === clientEmail.toLowerCase() : true;
                          }
                          const q = invoiceSearch.toLowerCase();
                          return (
                            inv.invoiceNumber.toLowerCase().includes(q) ||
                            inv.clientName.toLowerCase().includes(q) ||
                            inv.clientEmail.toLowerCase().includes(q) ||
                            inv.status.toLowerCase().includes(q) ||
                            inv.totalAmount.toString().includes(q)
                          );
                        })
                        .sort((a, b) => {
                          // Prioritize unpaid / partial invoices over paid
                          const aPaid = a.status === 'paid' ? 1 : 0;
                          const bPaid = b.status === 'paid' ? 1 : 0;
                          return aPaid - bPaid;
                        })
                        .map((inv) => {
                          const isPaid = inv.status === 'paid';
                          const isPartial = inv.status === 'partial';
                          return (
                            <button
                              key={inv.id}
                              type="button"
                              onClick={() => handleSelectInvoice(inv)}
                              className={`w-full text-left px-4 py-2.5 hover:bg-zinc-800/70 transition flex items-center justify-between text-xs ${isPaid ? 'opacity-70 bg-zinc-950/50' : ''}`}
                            >
                              <div className="min-w-0 pr-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono font-bold text-amber-400">#{inv.invoiceNumber}</span>
                                  <span className="text-zinc-200 font-semibold truncate">{inv.clientName}</span>
                                  <span className={`text-[10px] px-2 py-0.2 rounded-full font-bold uppercase border ${
                                    isPaid 
                                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                                      : isPartial
                                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                      : 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                                  }`}>
                                    {isPaid ? '✓ Paid in Full' : isPartial ? 'Partial Paid' : inv.status || 'Unpaid'}
                                  </span>
                                </div>
                                <p className="text-zinc-500 text-[11px] mt-0.5 truncate">
                                  {inv.clientEmail} &bull; Due: {inv.dueDate || 'Upon receipt'}
                                  {inv.depositAmount !== undefined && inv.depositAmount > 0 && ` • Deposit: $${inv.depositAmount.toFixed(2)}`}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="font-black font-mono text-zinc-100">${inv.totalAmount.toFixed(2)}</span>
                                <span className="block text-[10px] text-amber-400 font-semibold uppercase mt-0.5">
                                  {isPaid ? 'Link Invoice' : 'Link & Populate'}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      {invoices.length === 0 && (
                        <p className="p-3 text-xs text-zinc-500 text-center">No invoices found.</p>
                      )}
                    </div>
                  )}
                </div>

              </div>

              {/* Row 2: CRM Client Autofill & Organization Details */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* CRM Client Picker */}
                <div className="relative" ref={customerDropdownRef}>
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Client Autofill (CRM)</span>
                    </span>
                    <span className="text-[10px] text-zinc-500 lowercase font-mono">
                      {customers.length} in database
                    </span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search client by name, company, or email..."
                      value={customerSearch}
                      onFocus={() => setIsCustomerDropdownOpen(true)}
                      onChange={(e) => {
                        setCustomerSearch(e.target.value);
                        setIsCustomerDropdownOpen(true);
                      }}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                    />
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {isCustomerDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-zinc-950 border border-zinc-800 rounded-xl max-h-56 overflow-y-auto shadow-2xl z-20 divide-y divide-zinc-800/60 custom-scrollbar">
                      {customers
                        .filter(c => {
                          if (!customerSearch.trim()) return true;
                          const q = customerSearch.toLowerCase();
                          return (
                            c.name.toLowerCase().includes(q) || 
                            c.email.toLowerCase().includes(q) ||
                            (c.company && c.company.toLowerCase().includes(q)) ||
                            (c.phone && c.phone.includes(q))
                          );
                        })
                        .map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setClientName(c.name);
                              setClientEmail(c.email);
                              setClientPhone(c.phone || '');
                              if (c.company) setClientCompany(c.company);
                              if (c.title) setClientTitle(c.title);
                              setCustomerId(c.id);
                              setCustomerSearch(`${c.name} (${c.email})`);
                              setIsCustomerDropdownOpen(false);
                              setPlaceholderValues(prev => ({
                                ...prev,
                                'Client Name': c.name,
                                'Client Company Name': c.company || c.name,
                                'Client Title': c.title || 'Authorized Representative',
                                'Signer Title': c.title || 'Authorized Representative',
                                'Client Address': c.address || '',
                                'Client City': c.city || '',
                                'Client State': c.state || '',
                                'Client Zip': c.zip || ''
                              }));
                            }}
                            className="w-full text-left px-4 py-2 hover:bg-zinc-800/70 transition flex items-center justify-between text-xs"
                          >
                            <div className="min-w-0 pr-2">
                              <p className="font-semibold text-zinc-200 truncate">{c.name}</p>
                              <p className="text-zinc-500 text-[11px] truncate">
                                {c.email} {c.company ? `• ${c.company}` : ''}
                              </p>
                            </div>
                            <span className="text-[10px] text-amber-500 font-mono shrink-0">Select</span>
                          </button>
                        ))}
                      {customers.length === 0 && (
                        <p className="p-3 text-xs text-zinc-500 text-center">No customers found.</p>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Client Company / Organization</span>
                  </label>
                  <input
                    type="text"
                    value={clientCompany}
                    onChange={(e) => {
                      setClientCompany(e.target.value);
                      setPlaceholderValues(prev => ({ ...prev, 'Client Company Name': e.target.value }));
                    }}
                    placeholder="e.g. Acme Corporation LLC"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">
                    Signer Job Title / Role
                  </label>
                  <input
                    type="text"
                    value={clientTitle}
                    onChange={(e) => {
                      setClientTitle(e.target.value);
                      setPlaceholderValues(prev => ({ ...prev, 'Client Title': e.target.value, 'Signer Title': e.target.value }));
                    }}
                    placeholder="e.g. CEO, Managing Member, Founder"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>

              </div>

              {/* Row 3: Client Info Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">
                    Client Legal Name <span className="text-amber-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => {
                      setClientName(e.target.value);
                      setPlaceholderValues(prev => ({ ...prev, 'Client Name': e.target.value }));
                    }}
                    placeholder="e.g. John Doe / Acme Corp"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">
                    Client Email <span className="text-amber-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">
                    Client Phone (for SMS signing link)
                  </label>
                  <input
                    type="tel"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Row 4: Agreement Title and Linked Invoice */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">
                    Agreement Title <span className="text-amber-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={contractTitle}
                    onChange={(e) => setContractTitle(e.target.value)}
                    placeholder="Master Service Agreement"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1 flex items-center justify-between">
                    <span>Linked Invoice Ref</span>
                    {invoiceReference && (
                      <span className="text-[10px] text-emerald-400 font-mono">Linked</span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={invoiceReference}
                    onChange={(e) => setInvoiceReference(e.target.value)}
                    placeholder="e.g. INV-BOS-1001"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              {/* Detected Placeholders Editor */}
              {detectedPlaceholders.length > 0 && (
                <div className="bg-zinc-950/80 border border-amber-500/20 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> Template Placeholders Detected ({detectedPlaceholders.length})
                    </span>
                    <button
                      type="button"
                      onClick={handleApplyPlaceholders}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 rounded-lg text-xs font-semibold border border-amber-500/40 transition"
                    >
                      <RotateCcw className="w-3 h-3" /> Apply Values to Document
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {detectedPlaceholders.map((p) => (
                      <div key={p}>
                        <label className="block text-[11px] font-mono text-zinc-400 mb-1 truncate" title={p}>
                          [{p}]
                        </label>
                        <input
                          type="text"
                          value={placeholderValues[p] || ''}
                          onChange={(e) => setPlaceholderValues({ ...placeholderValues, [p]: e.target.value })}
                          placeholder={`Enter ${p}...`}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Document Editor / Live Preview Switcher */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Agreement Text Content
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('edit')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        previewMode === 'edit'
                          ? 'bg-amber-500 text-black font-bold'
                          : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Edit Markdown
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('preview')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        previewMode === 'preview'
                          ? 'bg-amber-500 text-black font-bold'
                          : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Preview Formatted
                    </button>
                  </div>
                </div>

                {previewMode === 'edit' ? (
                  <textarea
                    rows={8}
                    value={documentContent}
                    onChange={(e) => setDocumentContent(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 sm:p-4 text-xs font-mono text-zinc-200 leading-relaxed focus:outline-none focus:border-amber-500 min-h-[160px] sm:min-h-[260px] resize-y"
                    placeholder="Enter agreement text..."
                  />
                ) : (
                  <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-6 max-h-96 overflow-y-auto text-xs text-zinc-300 leading-relaxed space-y-3">
                    {documentContent.split('\n\n').map((para, idx) => (
                      <p key={idx} className="whitespace-pre-line">{para}</p>
                    ))}
                  </div>
                )}
              </div>

            </div>

            {/* Modal Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 sm:px-6 sm:py-4 border-t border-zinc-800 bg-zinc-950/90 gap-3 shrink-0">
              <span className="text-[11px] text-zinc-500 hidden sm:inline">
                Placeholders are populated into final text prior to dispatch.
              </span>
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 sm:flex-none px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleSaveContract(false)}
                  className="flex-1 sm:flex-none px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-semibold border border-zinc-700 transition"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleSaveContract(true)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black rounded-xl text-xs font-bold uppercase tracking-wider transition shadow-lg shadow-amber-500/10 cursor-pointer"
                >
                  {isSubmitting ? 'Saving...' : 'Save & Send Invite'}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* DISPATCH / SEND MODAL */}
      {sendModalDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-lg rounded-2xl shadow-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800 mb-4">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-bold text-zinc-100">Send E-Signature Invitation</h3>
              </div>
              <button
                onClick={() => setSendModalDoc(null)}
                className="text-zinc-400 hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <span className="text-xs text-zinc-400">Document:</span>
                <p className="text-sm font-bold text-zinc-200">{sendModalDoc.title}</p>
                <p className="text-xs font-mono text-zinc-400">Ref #{sendModalDoc.contractNumber}</p>
              </div>

              <div className="bg-zinc-950 p-3.5 rounded-xl border border-zinc-800 space-y-2">
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendEmail}
                    onChange={(e) => setSendEmail(e.target.checked)}
                    className="rounded border-zinc-700 text-amber-500 focus:ring-amber-500/20 bg-zinc-900"
                  />
                  <span>Send Branded Invitation Email to: <strong>{sendModalDoc.clientEmail}</strong></span>
                </label>

                {sendModalDoc.clientPhone && (
                  <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendSms}
                      onChange={(e) => setSendSms(e.target.checked)}
                      className="rounded border-zinc-700 text-amber-500 focus:ring-amber-500/20 bg-zinc-900"
                    />
                    <span>Send SMS Text Notification to: <strong>{sendModalDoc.clientPhone}</strong></span>
                  </label>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">
                  Custom Personal Note (Optional)
                </label>
                <textarea
                  rows={3}
                  value={sendNote}
                  onChange={(e) => setSendNote(e.target.value)}
                  placeholder="Add any message to include in the email invitation..."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSendModalDoc(null)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSending || (!sendEmail && !sendSms)}
                  onClick={handleExecuteSend}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black rounded-xl text-xs font-bold uppercase tracking-wider transition shadow-lg shadow-amber-500/10 cursor-pointer"
                >
                  {isSending ? 'Sending Invitation...' : 'Dispatch E-Sign Invite'}
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* AUDIT LOG MODAL */}
      {auditDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-lg rounded-2xl shadow-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800 mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-zinc-100">Certified Audit Log</h3>
              </div>
              <button
                onClick={() => setAuditDoc(null)}
                className="text-zinc-400 hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-sm font-bold text-zinc-200">{auditDoc.title}</p>
                <p className="text-xs text-zinc-400">Ref #{auditDoc.contractNumber} &bull; Client: {auditDoc.clientName}</p>
              </div>

              {auditDoc.status === 'signed' && (
                <div className="bg-emerald-950/20 border border-emerald-500/30 p-3.5 rounded-xl text-xs space-y-1.5">
                  <p className="text-emerald-300 font-bold">Execution Record:</p>
                  <p className="text-zinc-300">Signer: <strong>{auditDoc.signerName}</strong> ({auditDoc.signerTitle || 'Signer'})</p>
                  <p className="text-zinc-400">Timestamp: {auditDoc.signedAt?.toDate ? auditDoc.signedAt.toDate().toLocaleString() : 'Recent'}</p>
                  <p className="text-zinc-400">IP Verification: <span className="font-mono text-zinc-300">{auditDoc.signerIp || 'Verified IP'}</span></p>
                </div>
              )}

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400 block mb-2">
                  Event History
                </span>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {(auditDoc.history || []).map((h, i) => (
                    <div key={i} className="bg-zinc-950 p-2.5 rounded-lg border border-zinc-800 text-xs">
                      <div className="flex items-center justify-between text-[11px] text-zinc-500 mb-1">
                        <span className="font-mono uppercase font-bold text-amber-400">{h.action}</span>
                        <span>{new Date(h.timestamp).toLocaleString()}</span>
                      </div>
                      <p className="text-zinc-300">{h.notes || 'Event recorded'}</p>
                      {h.recipient && <p className="text-zinc-500 text-[10px] mt-0.5">Target: {h.recipient} ({h.channel})</p>}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 text-right">
                <button
                  type="button"
                  onClick={() => setAuditDoc(null)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-semibold"
                >
                  Close
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
}
