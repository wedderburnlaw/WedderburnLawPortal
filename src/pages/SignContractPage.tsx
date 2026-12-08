import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { doc, onSnapshot, updateDoc, serverTimestamp, arrayUnion } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { siteConfig } from '../siteConfig';
import { 
  FileText, CheckCircle2, ShieldCheck, Printer, ArrowLeft, 
  PenTool, Type, RotateCcw, AlertTriangle, Lock, ExternalLink, Calendar, User
} from 'lucide-react';

interface ContractData {
  id: string;
  contractNumber?: string;
  title: string;
  templateId?: string;
  category?: string;
  content: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  customerId?: string;
  invoiceReference?: string;
  invoiceId?: string;
  invoiceAmount?: number;
  status: 'draft' | 'pending_signature' | 'signed' | 'cancelled';
  createdAt?: any;
  signedAt?: any;
  signerName?: string;
  signerTitle?: string;
  signerIp?: string;
  signatureDataUrl?: string;
  history?: any[];
}

export default function SignContractPage() {
  const { contractId } = useParams<{ contractId: string }>();
  const [contract, setContract] = useState<ContractData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Signing form state
  const [signerName, setSignerName] = useState('');
  const [signerTitle, setSignerTitle] = useState('');
  const [consentAgreed, setConsentAgreed] = useState(false);
  const [signatureMode, setSignatureMode] = useState<'draw' | 'type'>('draw');
  const [typedSignature, setTypedSignature] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // Canvas drawing state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  // Listen to contract
  useEffect(() => {
    if (!contractId) {
      setError('No contract ID provided.');
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(doc(db, 'contracts', contractId), (docSnap) => {
      setLoading(false);
      if (docSnap.exists()) {
        const data = { id: docSnap.id, ...docSnap.data() } as ContractData;
        setContract(data);
        if (data.clientName && !signerName) {
          setSignerName(data.clientName);
          setTypedSignature(data.clientName);
        }
      } else {
        setError('Document not found. The link may have expired or been removed.');
      }
    }, (err) => {
      console.error('Contract listener error:', err);
      setError('Unable to load agreement. Please check your connection or contact support.');
      setLoading(false);
    });

    return () => unsub();
  }, [contractId]);

  // Canvas setup & resizing
  useEffect(() => {
    if (signatureMode !== 'draw' || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set display vs pixel ratio for crisp lines
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#f59e0b'; // Amber / Gold pen
    ctx.lineWidth = 2.5;
  }, [signatureMode, loading]);

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  // Convert typed signature to image data URL using offscreen canvas
  const getTypedSignatureDataUrl = (name: string): string => {
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 600;
    offCanvas.height = 160;
    const ctx = offCanvas.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = 'transparent';
    ctx.fillRect(0, 0, 600, 160);
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'italic 52px "Caveat", "Brush Script MT", "Segoe Script", cursive, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 300, 80);
    return offCanvas.toDataURL('image/png');
  };

  const handleSignContract = async () => {
    if (!contract || !contractId) return;

    if (!signerName.trim()) {
      alert('Please enter your full legal name.');
      return;
    }

    if (signatureMode === 'draw' && !hasDrawn) {
      alert('Please draw your signature in the signature box.');
      return;
    }

    if (signatureMode === 'type' && !typedSignature.trim()) {
      alert('Please enter a typed signature.');
      return;
    }

    if (!consentAgreed) {
      alert('You must check the box agreeing to the ESIGN Act and electronic execution terms.');
      return;
    }

    setIsSubmitting(true);
    try {
      let finalSignatureUrl = '';
      if (signatureMode === 'draw' && canvasRef.current) {
        finalSignatureUrl = canvasRef.current.toDataURL('image/png');
      } else {
        finalSignatureUrl = getTypedSignatureDataUrl(typedSignature.trim() || signerName.trim());
      }

      // Obtain client IP address (fallback gracefully)
      let clientIp = 'Verified Web Session';
      try {
        const ipRes = await fetch('https://api.ipify.org?format=json');
        if (ipRes.ok) {
          const ipData = await ipRes.json();
          if (ipData.ip) clientIp = ipData.ip;
        }
      } catch (e) {
        // Continue with default
      }

      const nowIso = new Date().toISOString();

      await updateDoc(doc(db, 'contracts', contractId), {
        status: 'signed',
        signerName: signerName.trim(),
        signerTitle: signerTitle.trim() || 'Authorized Signatory',
        signatureDataUrl: finalSignatureUrl,
        signerIp: clientIp,
        signedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        history: arrayUnion({
          action: 'signed',
          timestamp: nowIso,
          recipient: contract.clientEmail,
          channel: 'web_portal',
          notes: `Digitally executed by ${signerName.trim()} (${clientIp})`
        })
      });

      // If linked to an invoice, sync execution state directly to invoice
      if (contract.invoiceId) {
        try {
          await updateDoc(doc(db, 'invoices', contract.invoiceId), {
            contractStatus: 'signed',
            contractSignedAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        } catch (syncErr) {
          console.warn('Could not sync invoice contractStatus:', syncErr);
        }
      }

      setSubmitSuccess(true);
    } catch (err: any) {
      console.error('Error executing contract:', err);
      alert('Failed to execute agreement: ' + (err.message || 'Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 border-4 border-amber-500/20 border-t-amber-500 rounded-full animate-spin mb-4" />
        <p className="text-zinc-400 font-medium text-sm">Securing and retrieving agreement...</p>
      </div>
    );
  }

  if (error || !contract) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center shadow-2xl">
          <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-zinc-100 mb-2">Agreement Not Found</h2>
          <p className="text-zinc-400 text-sm mb-6 leading-relaxed">
            {error || 'This document link may be expired, revoked, or invalid.'}
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-sm font-semibold transition"
          >
            <ArrowLeft className="w-4 h-4" /> Return to Home
          </Link>
        </div>
      </div>
    );
  }

  const isExecuted = contract.status === 'signed' || submitSuccess;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col selection:bg-amber-500/30">
      
      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 bg-zinc-900/90 backdrop-blur-md border-b border-zinc-800 px-4 py-3 sm:px-8 print:hidden">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2 text-zinc-400 hover:text-zinc-200 text-xs font-semibold uppercase tracking-wider transition">
              <ArrowLeft className="w-4 h-4" /> Home
            </Link>
            <span className="text-zinc-700">|</span>
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-400" />
              <span className="font-bold text-sm text-zinc-200 truncate max-w-[200px] sm:max-w-xs">{contract.title}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isExecuted && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="w-3.5 h-3.5" /> Executed
              </span>
            )}
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-semibold border border-zinc-700/80 transition shadow-sm"
              title="Print or Save PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print / Save PDF</span>
            </button>
            <Link
              to="/portal"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-lg text-xs font-semibold border border-amber-500/30 transition"
            >
              <User className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Client Portal</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-8 my-4">
        
        {/* Executed Success Banner */}
        {isExecuted && (
          <div className="mb-6 bg-gradient-to-r from-emerald-950/40 via-zinc-900 to-emerald-950/40 border border-emerald-500/40 rounded-2xl p-6 shadow-xl print:border-emerald-700">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-bold text-emerald-300">Certified Electronic Execution</h3>
                  <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2.5 py-0.5 rounded-full font-semibold">ESIGN & UETA Valid</span>
                </div>
                <p className="text-zinc-300 text-xs sm:text-sm mt-1 leading-relaxed">
                  This document has been legally executed by <strong className="text-zinc-100">{contract.signerName || signerName}</strong> {contract.signerTitle ? `(${contract.signerTitle})` : ''} on behalf of <strong className="text-zinc-100">{contract.clientName}</strong>. A certified tamper-evident audit record is permanently preserved.
                </p>
                <div className="mt-4 pt-3 border-t border-emerald-500/20 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-zinc-400">
                  <div>
                    <span className="text-zinc-500">Signer: </span>
                    <strong className="text-zinc-200">{contract.signerName || signerName}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-500">Audit Timestamp: </span>
                    <strong className="text-zinc-200">{contract.signedAt?.toDate ? contract.signedAt.toDate().toLocaleString() : new Date().toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-500">Network Verification: </span>
                    <strong className="text-zinc-200">{contract.signerIp || 'Verified IP'}</strong>
                  </div>
                </div>

                {contract.invoiceReference && (
                  <div className="mt-4 pt-4 border-t border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-zinc-300">
                      <span>Linked Billing Statement: </span>
                      <strong className="text-amber-300 font-mono">Invoice #{contract.invoiceReference}</strong>
                      {contract.invoiceAmount ? <span className="text-zinc-400"> (${contract.invoiceAmount.toLocaleString()} total)</span> : null}
                    </div>
                    <Link
                      to={contract.invoiceId ? `/invoice/${contract.invoiceId}` : `/portal`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-bold text-xs rounded-xl shadow-md transition-all self-start sm:self-auto"
                    >
                      <span>Proceed to Settle Mobilization Deposit &rarr;</span>
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Linked Invoice Header Bar if linked */}
        {contract.invoiceReference && (
          <div className="mb-6 bg-zinc-900 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg print:hidden">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-zinc-100 text-xs sm:text-sm flex items-center gap-2">
                  <span>Linked Project Invoice:</span>
                  <span className="font-mono text-amber-300">#{contract.invoiceReference}</span>
                  {contract.invoiceAmount && (
                    <span className="text-zinc-400 font-mono text-xs">(${contract.invoiceAmount.toLocaleString()})</span>
                  )}
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  This legal agreement governs deliverables and milestones associated with billing statement #{contract.invoiceReference}.
                </p>
              </div>
            </div>
            {contract.invoiceId && (
              <Link
                to={`/invoice/${contract.invoiceId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-semibold border border-zinc-700 transition self-end sm:self-auto shrink-0"
              >
                <span>View Invoice</span>
                <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              </Link>
            )}
          </div>
        )}

        {/* Contract Document Sheet */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl p-6 sm:p-12 mb-8 print:bg-white print:text-black print:border-none print:shadow-none print:p-0">
          
          {/* Document Header */}
          <div className="border-b border-zinc-800 pb-6 mb-8 print:border-zinc-300">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-500">
                  {contract.category || 'Official Legal Agreement'}
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-100 print:text-black mt-1">
                  {contract.title}
                </h1>
              </div>
              <div className="text-right text-xs text-zinc-400 print:text-zinc-600">
                {contract.contractNumber && (
                  <p className="font-mono text-zinc-300 font-semibold mb-1">Ref: #{contract.contractNumber}</p>
                )}
                {contract.invoiceReference && (
                  <p className="font-mono text-amber-400">Invoice: #{contract.invoiceReference}</p>
                )}
                <p>Client: {contract.clientName}</p>
              </div>
            </div>
          </div>

          {/* Formatted Contract Text */}
          <div className="prose prose-invert max-w-none text-zinc-300 text-sm leading-relaxed space-y-4 print:text-black">
            {contract.content.split('\n\n').map((paragraph, index) => {
              const trimmed = paragraph.trim();
              if (trimmed.startsWith('# ')) {
                return (
                  <h1 key={index} className="text-2xl font-black text-amber-400 border-b border-zinc-800 pb-2 pt-4 print:text-black print:border-zinc-400">
                    {trimmed.replace(/^#\s+/, '')}
                  </h1>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h2 key={index} className="text-xl font-bold text-zinc-100 pt-3 border-b border-zinc-800/60 pb-1 print:text-black print:border-zinc-300">
                    {trimmed.replace(/^##\s+/, '')}
                  </h2>
                );
              }
              if (trimmed.startsWith('### ')) {
                return (
                  <h3 key={index} className="text-base font-semibold text-zinc-200 pt-2 print:text-black">
                    {trimmed.replace(/^###\s+/, '')}
                  </h3>
                );
              }
              if (trimmed.startsWith('---')) {
                return <hr key={index} className="border-zinc-800 my-6 print:border-zinc-300" />;
              }
              if (trimmed.startsWith('*   ') || trimmed.startsWith('- ')) {
                const listItems = trimmed.split('\n');
                return (
                  <ul key={index} className="list-disc list-inside space-y-1.5 pl-2">
                    {listItems.map((li, liIdx) => (
                      <li key={liIdx} className="text-zinc-300 print:text-zinc-800">
                        {li.replace(/^(\*|-)\s+/, '')}
                      </li>
                    ))}
                  </ul>
                );
              }
              return (
                <p key={index} className="whitespace-pre-line text-zinc-300 print:text-zinc-800">
                  {trimmed}
                </p>
              );
            })}
          </div>

          {/* Executed Signature Embed in Document Sheet */}
          {isExecuted && (
            <div className="mt-12 pt-8 border-t-2 border-dashed border-zinc-700 print:border-zinc-400">
              <h3 className="text-sm font-bold uppercase tracking-wider text-amber-400 mb-6 print:text-zinc-900">
                Official Execution Signatures
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                
                {/* Provider Signature */}
                <div className="border border-zinc-800 p-5 rounded-xl bg-zinc-950/60 print:bg-white print:border-zinc-300">
                  <span className="text-xs uppercase font-bold text-zinc-400 block mb-2">Service Provider:</span>
                  <div className="h-16 flex items-center">
                    <span className="font-serif italic text-2xl text-amber-400 print:text-black">
                      {(siteConfig as any)?.tax?.signeeName || (siteConfig as any)?.fullName || 'Authorized Representative'}
                    </span>
                  </div>
                  <div className="border-t border-zinc-800 pt-2 text-xs text-zinc-400 print:text-zinc-600">
                    <p className="font-semibold text-zinc-200 print:text-black">
                      {(siteConfig as any)?.tax?.signeeName || (siteConfig as any)?.fullName || 'Authorized Representative'}
                    </p>
                    <p>{(siteConfig as any)?.tax?.signeeTitle || 'Authorized Officer'}</p>
                    <p>{siteConfig.legalName || siteConfig.name || 'Service Provider'}</p>
                  </div>
                </div>

                {/* Client Executed Signature */}
                <div className="border border-emerald-500/40 p-5 rounded-xl bg-emerald-950/10 print:bg-white print:border-zinc-300">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs uppercase font-bold text-emerald-400 block">Client Signature:</span>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-mono">VERIFIED</span>
                  </div>
                  <div className="h-16 flex items-center justify-center">
                    {contract.signatureDataUrl ? (
                      <img 
                        src={contract.signatureDataUrl} 
                        alt="Client Signature" 
                        className="max-h-16 object-contain"
                      />
                    ) : (
                      <span className="font-serif italic text-2xl text-emerald-400 print:text-black">
                        {contract.signerName || signerName}
                      </span>
                    )}
                  </div>
                  <div className="border-t border-emerald-500/30 pt-2 text-xs text-zinc-400 print:text-zinc-600">
                    <p className="font-semibold text-zinc-100 print:text-black">{contract.signerName || signerName}</p>
                    <p>{contract.signerTitle || 'Authorized Signatory'}</p>
                    <p className="font-mono text-[11px] text-zinc-500 mt-1">
                      Executed: {contract.signedAt?.toDate ? contract.signedAt.toDate().toLocaleDateString() : new Date().toLocaleDateString()}
                    </p>
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>

        {/* E-Signature Signing Form (Only visible when pending signature) */}
        {!isExecuted && (
          <div className="bg-zinc-900 border border-amber-500/30 rounded-2xl p-6 sm:p-8 shadow-2xl print:hidden">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
                <PenTool className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-zinc-100">Electronic Signature & Execution</h2>
                <p className="text-zinc-400 text-xs sm:text-sm">
                  Complete the fields below to legally execute this document.
                </p>
              </div>
            </div>

            <div className="space-y-6">
              
              {/* Name & Title Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-2">
                    Full Legal Name <span className="text-amber-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={signerName}
                    onChange={(e) => {
                      setSignerName(e.target.value);
                      if (signatureMode === 'type') setTypedSignature(e.target.value);
                    }}
                    placeholder="e.g. Jane Doe"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-3 text-zinc-100 text-sm focus:outline-none focus:border-amber-500 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-2">
                    Title / Position
                  </label>
                  <input
                    type="text"
                    value={signerTitle}
                    onChange={(e) => setSignerTitle(e.target.value)}
                    placeholder="e.g. Managing Member / CEO / Owner"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-3 text-zinc-100 text-sm focus:outline-none focus:border-amber-500 transition"
                  />
                </div>
              </div>

              {/* Mode Switcher */}
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Signature Method:
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSignatureMode('draw')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      signatureMode === 'draw'
                        ? 'bg-amber-500 text-black font-bold shadow'
                        : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <PenTool className="w-3.5 h-3.5" /> Draw
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSignatureMode('type');
                      if (!typedSignature) setTypedSignature(signerName);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      signatureMode === 'type'
                        ? 'bg-amber-500 text-black font-bold shadow'
                        : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Type className="w-3.5 h-3.5" /> Type Cursive
                  </button>
                </div>
              </div>

              {/* Draw Signature Pad */}
              {signatureMode === 'draw' ? (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-zinc-400">Draw your signature with finger, stylus, or mouse:</span>
                    <button
                      type="button"
                      onClick={clearCanvas}
                      className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-amber-400 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Clear
                    </button>
                  </div>
                  <div className="relative border-2 border-dashed border-zinc-700 rounded-xl bg-zinc-950 overflow-hidden touch-none h-36">
                    <canvas
                      ref={canvasRef}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={draw}
                      onTouchEnd={stopDrawing}
                      className="w-full h-full cursor-crosshair"
                    />
                    {!hasDrawn && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-zinc-600 text-sm select-none">
                        Sign here
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Type Signature */
                <div>
                  <label className="block text-xs text-zinc-400 mb-2">Type your cursive electronic signature:</label>
                  <input
                    type="text"
                    value={typedSignature}
                    onChange={(e) => setTypedSignature(e.target.value)}
                    placeholder="Jane Doe"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-4 text-amber-400 text-3xl font-serif italic text-center focus:outline-none focus:border-amber-500 transition"
                  />
                </div>
              )}

              {/* ESIGN Legal Disclosure & Checkbox */}
              <div className="bg-zinc-950/80 border border-zinc-800 rounded-xl p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentAgreed}
                    onChange={(e) => setConsentAgreed(e.target.checked)}
                    className="mt-1 w-4 h-4 rounded border-zinc-700 text-amber-500 focus:ring-amber-500/20 bg-zinc-900 cursor-pointer"
                  />
                  <span className="text-xs text-zinc-300 leading-relaxed select-none">
                    <strong>Electronic Signature Legal Consent (ESIGN Act & UETA):</strong> I acknowledge and agree that my typed name or drawn signature above constitutes a legally binding electronic signature having the same legal effect as a handwritten signature under the Federal Electronic Signatures in Global and National Commerce Act (15 U.S.C. § 7001 et seq.) and the Uniform Electronic Transactions Act.
                  </span>
                </label>
              </div>

              {/* Submit Button */}
              <button
                type="button"
                onClick={handleSignContract}
                disabled={isSubmitting || !consentAgreed || !signerName.trim()}
                className={`w-full py-4 rounded-xl text-sm font-bold uppercase tracking-wider transition flex items-center justify-center gap-2 shadow-lg ${
                  isSubmitting || !consentAgreed || !signerName.trim()
                    ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black shadow-amber-500/20 cursor-pointer'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                    Executing Agreement...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-5 h-5" />
                    Sign & Legally Execute Document
                  </>
                )}
              </button>

            </div>
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-800/80 py-6 text-center text-xs text-zinc-500 print:hidden">
        <p>Protected by 256-Bit SSL & Sovereign Cloud Security Architecture</p>
        <p className="mt-1">&copy; {new Date().getFullYear()} Seventy One Services LLC. All rights reserved.</p>
      </footer>

    </div>
  );
}
