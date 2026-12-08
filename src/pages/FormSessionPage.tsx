import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, addDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { FileText, CheckCircle, ArrowLeft, ShieldCheck } from 'lucide-react';
import { AppForm, FormField } from '../modules/dashboard/FormsModule';

export function FormSessionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [form, setForm] = useState<AppForm | null>(null);
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Field values
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (!id) return;
    
    const fetchSessionAndForm = async () => {
      try {
        const sessionRef = doc(db, 'form_sessions', id);
        const sessionSnap = await getDoc(sessionRef);
        
        if (!sessionSnap.exists()) {
          setLoading(false);
          return;
        }

        const sessionData = sessionSnap.data();
        setSession({ id: sessionSnap.id, ...sessionData });

        if (sessionData.used) {
          // Already submitted
          setIsSuccess(true);
          setLoading(false);
          return;
        }

        const formRef = doc(db, 'forms', sessionData.formId);
        const formSnap = await getDoc(formRef);

        if (!formSnap.exists() || !formSnap.data().isActive) {
          setLoading(false);
          return;
        }

        const formDataObj = { id: formSnap.id, ...formSnap.data() } as AppForm;
        setForm(formDataObj);

        // Pre-fill data if a customer is linked
        if (sessionData.customerId) {
          const custSnap = await getDoc(doc(db, 'pos_customers', sessionData.customerId));
          if (custSnap.exists()) {
            const cust = custSnap.data();
            const initialData: Record<string, string> = {};
            
            formDataObj.fields.forEach(field => {
              if (field.autoFillKey) {
                initialData[field.id] = cust[field.autoFillKey] || '';
              }
            });
            
            setFormData(initialData);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    
    fetchSessionAndForm();
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || !session) return;
    
    setIsSubmitting(true);
    try {
      // Create submission
      await addDoc(collection(db, 'form_submissions'), {
        formId: form.id,
        customerId: session.customerId || null,
        data: formData,
        submittedAt: serverTimestamp()
      });

      // Mark session as used
      await updateDoc(doc(db, 'form_sessions', session.id), {
        used: true
      });

      setIsSuccess(true);
      
      // Optionally create a notification in Live Chat for the staff
      await addDoc(collection(db, 'activeSessions'), {
        contactMethod: 'email',
        customerEmail: 'system',
        customerName: 'System',
        createdAt: serverTimestamp(),
        lastMessage: serverTimestamp(),
        lastMessagePreview: `New Form Submission: ${form.title}`,
        status: 'open'
      });
      
    } catch (err) {
      console.error(err);
      alert("Failed to submit form.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFieldChange = (fieldId: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [fieldId]: value
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-950 flex justify-center items-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-surface-950 flex flex-col justify-center items-center px-4">
        <div className="bg-surface-900 border border-surface-800 rounded-3xl p-8 sm:p-12 text-center shadow-2xl max-w-lg w-full">
          <div className="w-20 h-20 bg-green-500/20 text-green-400 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10" />
          </div>
          <h2 className="text-3xl font-bold text-surface-50 mb-4">Received!</h2>
          <p className="text-surface-300 text-lg mb-8">
            Thank you. Your submission has been securely recorded.
          </p>
          <button 
            onClick={() => navigate('/')}
            className="w-full flex items-center justify-center gap-2 bg-primary-500 hover:bg-primary-400 text-surface-900 py-3.5 px-6 rounded-xl font-bold transition-colors"
          >
            <ArrowLeft className="w-5 h-5" /> Return Home
          </button>
        </div>
      </div>
    );
  }

  if (!form || !session) {
    return (
      <div className="min-h-screen bg-surface-950 flex flex-col justify-center items-center px-4 text-center">
        <FileText className="w-16 h-16 text-surface-700 mb-4 mx-auto" />
        <h2 className="text-2xl font-bold text-surface-50 mb-2">Form Not Found</h2>
        <p className="text-surface-400 mb-6 max-w-md">This link may be invalid, expired, or the form is no longer accepting responses.</p>
        <button onClick={() => navigate('/')} className="text-primary-400 hover:text-primary-300 flex items-center gap-2">
          <ArrowLeft className="w-4 h-4" /> Go to Homepage
        </button>
      </div>
    );
  }

  return (
    <div className="pt-24 pb-20 min-h-screen bg-surface-950">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-10 shadow-2xl">
          <div className="mb-10 text-center">
            <h1 className="text-3xl font-extrabold text-surface-50 mb-4">{form.title}</h1>
            {form.description && (
              <p className="text-surface-300 text-lg leading-relaxed">{form.description}</p>
            )}
            
            {session.customerId && (
              <div className="mt-6 inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 text-blue-400 px-4 py-2 rounded-lg text-sm">
                <ShieldCheck className="w-4 h-4" />
                This is a secure, personalized link.
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {form.fields.map(field => (
              <div key={field.id}>
                <label className="block text-sm font-medium text-surface-200 mb-2">
                  {field.label} {field.required && <span className="text-red-400">*</span>}
                </label>
                
                {field.type === 'longtext' ? (
                  <textarea
                    required={field.required}
                    value={formData[field.id] || ''}
                    onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    rows={4}
                    className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors resize-none"
                  ></textarea>
                ) : field.type === 'date' ? (
                  <input
                    type="date"
                    required={field.required}
                    value={formData[field.id] || ''}
                    onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors [color-scheme:dark]"
                  />
                ) : (
                  <input
                    type={field.type === 'email' ? 'email' : field.type === 'phone' ? 'tel' : 'text'}
                    required={field.required}
                    value={formData[field.id] || ''}
                    onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                  />
                )}
              </div>
            ))}

            <div className="pt-6 border-t border-surface-800">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-primary-500 hover:bg-primary-400 text-surface-900 py-4 rounded-xl font-bold text-lg transition-colors shadow-lg shadow-primary-500/20 disabled:opacity-50 flex justify-center items-center gap-3"
              >
                {isSubmitting ? 'Submitting...' : 'Submit securely'}
              </button>
              <p className="text-center text-xs text-surface-500 mt-4">
                Your data is transmitted securely and encrypted.
              </p>
            </div>
          </form>

        </div>
      </div>
    </div>
  );
}
