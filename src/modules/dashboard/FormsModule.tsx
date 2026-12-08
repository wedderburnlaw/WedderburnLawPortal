import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, setDoc, addDoc, serverTimestamp, deleteDoc, where, getDocs } from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { FileText, Plus, Search, Edit2, Trash2, Link as LinkIcon, X, Eye, Send } from 'lucide-react';
import { Customer } from '../../types';
import { useLocationContext } from '../../contexts/LocationContext';
import { FormsGridView } from '../../views/dashboard/forms/FormsGridView';

export interface FormField {
  id: string;
  type: 'text' | 'longtext' | 'email' | 'phone' | 'date';
  label: string;
  required: boolean;
  autoFillKey?: 'firstName' | 'lastName' | 'email' | 'phone';
}

export interface AppForm {
  id: string;
  title: string;
  description: string;
  fields: FormField[];
  isActive: boolean;
  createdAt: any;
}

export interface FormSubmission {
  id: string;
  formId: string;
  customerId?: string;
  data: Record<string, string>;
  submittedAt: any;
}

export function FormsModule() {
  const [forms, setForms] = useState<AppForm[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const { activeLocationId } = useLocationContext();
  
  // Modals
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingForm, setEditingForm] = useState<AppForm | null>(null);
  const [viewingFormId, setViewingFormId] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  
  // Send Form Modal
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const [selectedCustomerToSent, setSelectedCustomerToSent] = useState<string>('');

  // Form Builder State
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    isActive: true,
  });
  const [formFields, setFormFields] = useState<FormField[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'forms'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fd: AppForm[] = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        if ((data.locationId || 'main_store') === activeLocationId) {
          fd.push({ id: doc.id, ...data } as AppForm);
        }
      });
      fd.sort((a, b) => b.createdAt?.toMillis() - a.createdAt?.toMillis());
      setForms(fd);
    });

    const cq = query(collection(db, 'pos_customers'));
    const cUnsub = onSnapshot(cq, (snapshot) => {
      const cd: Customer[] = [];
      snapshot.forEach(doc => cd.push({ id: doc.id, ...doc.data() } as Customer));
      setCustomers(cd);
    });

    return () => { unsubscribe(); cUnsub(); };
  }, [activeLocationId]);

  const openAddModal = () => {
    setEditingForm(null);
    setFormData({ title: '', description: '', isActive: true });
    setFormFields([
      { id: Date.now().toString(), type: 'text', label: 'First Name', required: true, autoFillKey: 'firstName' },
      { id: (Date.now() + 1).toString(), type: 'email', label: 'Email', required: true, autoFillKey: 'email' }
    ]);
    setIsFormModalOpen(true);
  };

  const openEditModal = (f: AppForm) => {
    setEditingForm(f);
    setFormData({ title: f.title, description: f.description || '', isActive: f.isActive });
    setFormFields(f.fields || []);
    setIsFormModalOpen(true);
  };

  const handleDelete = async (id: string, title: string) => {
    if (window.confirm(`Delete form "${title}"? This won't delete past submissions, but the form will be inaccessible.`)) {
      await deleteDoc(doc(db, 'forms', id));
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || formFields.length === 0) {
      alert("Title and at least one field are required."); return;
    }

    const data = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      fields: formFields,
      isActive: formData.isActive,
      updatedAt: serverTimestamp()
    };

    try {
      if (editingForm) {
        await setDoc(doc(db, 'forms', editingForm.id), data, { merge: true });
      } else {
        await addDoc(collection(db, 'forms'), { ...data, createdAt: serverTimestamp(), locationId: activeLocationId });
      }
      setIsFormModalOpen(false);
    } catch (err) {
      console.error(err);
      alert("Failed to save form");
    }
  };

  const loadSubmissions = async (formId: string) => {
    const q = query(collection(db, 'form_submissions'), where('formId', '==', formId));
    const snap = await getDocs(q);
    const subs: FormSubmission[] = [];
    snap.forEach(d => subs.push({ id: d.id, ...d.data() } as FormSubmission));
    subs.sort((a,b) => b.submittedAt?.toMillis() - a.submittedAt?.toMillis());
    setSubmissions(subs);
    setViewingFormId(formId);
  };

  const handleSendForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingForm || !selectedCustomerToSent) return;

    try {
      const sessionRef = await addDoc(collection(db, 'form_sessions'), {
        formId: editingForm.id,
        customerId: selectedCustomerToSent,
        createdAt: serverTimestamp(),
        used: false,
        locationId: activeLocationId
      });
      
      const link = `${window.location.origin}/forms/session/${sessionRef.id}`;
      navigator.clipboard.writeText(link);
      alert("Smart Link created and copied to clipboard! You can now send this link to the customer.");
      setIsSendModalOpen(false);
    } catch (err) {
      console.error(err);
      alert("Failed to generate link");
    }
  };

  const addField = (type: FormField['type']) => {
    setFormFields([...formFields, {
      id: Date.now().toString(),
      type,
      label: 'New Field',
      required: false
    }]);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-surface-950 relative overflow-hidden">
      
      {viewingFormId && (
        <div className="absolute inset-0 z-40 bg-surface-950 flex flex-col">
          <div className="p-6 border-b border-surface-800 flex justify-between items-center bg-surface-900 shrink-0">
            <div>
              <h2 className="text-xl font-bold">Submissions</h2>
              <p className="text-surface-400 text-sm">{submissions.length} total submissions</p>
            </div>
            <button onClick={() => setViewingFormId(null)} className="px-4 py-2 bg-surface-800 rounded-xl hover:bg-surface-700 transition-colors">Close</button>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            <div className="space-y-4">
              {submissions.length === 0 ? (
                <p className="text-surface-500">No submissions yet.</p>
              ) : (
                submissions.map(sub => (
                  <div key={sub.id} className="bg-surface-900 p-5 rounded-2xl border border-surface-800">
                    <p className="text-xs text-surface-500 mb-4">{sub.submittedAt?.toDate()?.toLocaleString()}</p>
                    <div className="grid grid-cols-2 gap-4">
                      {Object.entries(sub.data).map(([key, val]) => (
                        <div key={key}>
                          <p className="text-xs font-semibold text-surface-400 uppercase">{key}</p>
                          <p className="text-surface-100">{val || '-'}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="p-5 border-b border-surface-800 bg-surface-900 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-surface-100 flex items-center gap-2">
              <FileText className="w-6 h-6 text-primary-500" />
              Smart Forms
            </h2>
            <p className="text-surface-400 text-sm mt-1">Create forms that auto-fill for your clients.</p>
          </div>
          <button 
            onClick={openAddModal}
            className="flex items-center gap-2 bg-primary-500 hover:bg-primary-400 text-surface-900 px-4 py-2.5 rounded-xl font-semibold transition-colors"
          >
            <Plus className="w-5 h-5" /> Create Form
          </button>
        </div>
      </div>

      {/* Forms Grid */}
      <FormsGridView
        forms={forms}
        onLoadSubmissions={loadSubmissions}
        onSendForm={(form) => { setEditingForm(form); setIsSendModalOpen(true); }}
        onEditForm={openEditModal}
        onDeleteForm={handleDelete}
      />

      {/* Form Builder Modal */}
      {isFormModalOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col h-[90vh]">
            <div className="p-6 border-b border-surface-800 flex justify-between items-center shrink-0">
              <h3 className="text-xl font-bold">{editingForm ? 'Edit Form' : 'New Form Builder'}</h3>
              <button onClick={() => setIsFormModalOpen(false)} className="text-surface-400 hover:text-white"><X /></button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 flex flex-col md:flex-row gap-8">
              {/* Left Column - Form Details & Field Palette */}
              <div className="w-full md:w-1/3 space-y-6">
                <div className="space-y-4 bg-surface-950 p-4 rounded-xl border border-surface-800">
                  <input type="text" placeholder="Form Title" required value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-white" />
                  <textarea placeholder="Form Description" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-white resize-none" rows={3}></textarea>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={formData.isActive} onChange={e => setFormData({...formData, isActive: e.target.checked})} className="rounded text-primary-500 bg-surface-900 border-surface-700" />
                    <span className="text-sm">Accepting Submissions</span>
                  </label>
                </div>

                <div>
                  <h4 className="text-sm font-semibold uppercase tracking-wider text-surface-500 mb-3">Add Fields</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => addField('text')} className="bg-surface-800 hover:bg-surface-700 py-2 rounded-lg text-sm border border-surface-700">+ Short Text</button>
                    <button onClick={() => addField('longtext')} className="bg-surface-800 hover:bg-surface-700 py-2 rounded-lg text-sm border border-surface-700">+ Long Text</button>
                    <button onClick={() => addField('email')} className="bg-surface-800 hover:bg-surface-700 py-2 rounded-lg text-sm border border-surface-700">+ Email</button>
                    <button onClick={() => addField('phone')} className="bg-surface-800 hover:bg-surface-700 py-2 rounded-lg text-sm border border-surface-700">+ Phone</button>
                    <button onClick={() => addField('date')} className="bg-surface-800 hover:bg-surface-700 py-2 rounded-lg text-sm border border-surface-700">+ Date</button>
                  </div>
                </div>
              </div>

              {/* Right Column - Field Editor */}
              <div className="w-full md:w-2/3 space-y-3">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-surface-500 mb-2">Form Canvas</h4>
                {formFields.map((field, idx) => (
                  <div key={field.id} className="bg-surface-800 border border-surface-700 p-4 rounded-xl flex gap-4 items-start">
                    <div className="flex-1 space-y-3">
                      <div className="flex gap-3">
                        <input 
                          type="text" 
                          value={field.label} 
                          onChange={(e) => {
                            const newF = [...formFields];
                            newF[idx].label = e.target.value;
                            setFormFields(newF);
                          }}
                          className="flex-1 bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-white" 
                          placeholder="Field Label"
                        />
                        <select 
                          value={field.autoFillKey || ''}
                          onChange={(e) => {
                            const newF = [...formFields];
                            newF[idx].autoFillKey = e.target.value as any || undefined;
                            setFormFields(newF);
                          }}
                          className="bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-400 text-sm"
                        >
                          <option value="">No Auto-fill</option>
                          <option value="firstName">Auto: First Name</option>
                          <option value="lastName">Auto: Last Name</option>
                          <option value="email">Auto: Email</option>
                          <option value="phone">Auto: Phone</option>
                        </select>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={field.required}
                          onChange={(e) => {
                            const newF = [...formFields];
                            newF[idx].required = e.target.checked;
                            setFormFields(newF);
                          }}
                          className="rounded text-primary-500 bg-surface-900 border-surface-700" 
                        />
                        <span className="text-xs">Required Field</span>
                      </label>
                    </div>
                    <button 
                      onClick={() => setFormFields(formFields.filter((_, i) => i !== idx))}
                      className="p-2 text-surface-500 hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 border-t border-surface-800 flex justify-end shrink-0">
              <button onClick={handleSaveForm} className="bg-primary-500 text-surface-900 px-6 py-2.5 rounded-xl font-bold hover:bg-primary-400">
                Save Form
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Send Form Modal */}
      {isSendModalOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-md shadow-2xl p-6">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">Generate Smart Link</h3>
              <button onClick={() => setIsSendModalOpen(false)} className="text-surface-400 hover:text-white"><X /></button>
            </div>
            
            <p className="text-surface-300 text-sm mb-4">
              Select a client to pre-fill their known data (name, email, phone) into the form.
            </p>

            <form onSubmit={handleSendForm}>
              <select 
                required
                value={selectedCustomerToSent}
                onChange={(e) => setSelectedCustomerToSent(e.target.value)}
                className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 mb-6 focus:border-primary-500 text-white"
              >
                <option value="">Select a Client...</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>{c.firstName} {c.lastName} ({c.email || 'No email'})</option>
                ))}
              </select>

              <button type="submit" className="w-full bg-primary-500 text-surface-900 font-bold py-3 rounded-xl flex items-center justify-center gap-2">
                <LinkIcon className="w-5 h-5" /> Generate Link
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
