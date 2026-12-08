import React from 'react';
import { Eye, Send, Edit2, Trash2 } from 'lucide-react';
import { AppForm } from '../../../modules/dashboard/FormsModule';

interface FormsGridViewProps {
  forms: AppForm[];
  onLoadSubmissions: (formId: string) => void;
  onSendForm: (form: AppForm) => void;
  onEditForm: (form: AppForm) => void;
  onDeleteForm: (id: string, title: string) => void;
}

export function FormsGridView({
  forms,
  onLoadSubmissions,
  onSendForm,
  onEditForm,
  onDeleteForm,
}: FormsGridViewProps) {
  return (
    <div className="flex-1 p-6 pb-28 md:pb-6 overflow-y-auto custom-scrollbar">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {forms.map(form => (
          <div key={form.id} className="bg-surface-900 border border-surface-800 rounded-2xl p-5 flex flex-col hover:border-primary-500/50 transition-colors">
            <div className="flex justify-between items-start mb-2">
              <h3 className="text-xl font-bold text-surface-50">{form.title}</h3>
              <span className={`px-2 py-1 text-[10px] uppercase font-bold tracking-wider rounded ${form.isActive ? 'bg-green-500/10 text-green-400' : 'bg-surface-800 text-surface-500'}`}>
                {form.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <p className="text-surface-400 text-sm line-clamp-2 mb-6 flex-1">{form.description || 'No description'}</p>
            
            <div className="grid grid-cols-2 gap-2 mb-4">
              <button 
                onClick={() => onLoadSubmissions(form.id)}
                className="flex items-center justify-center gap-2 bg-surface-800 hover:bg-surface-700 py-2 rounded-xl text-sm transition-colors border border-surface-700"
              >
                <Eye className="w-4 h-4" /> Submissions
              </button>
              <button 
                onClick={() => onSendForm(form)}
                className="flex items-center justify-center gap-2 bg-primary-500/10 hover:bg-primary-500/20 text-primary-400 py-2 rounded-xl text-sm transition-colors border border-primary-500/20"
              >
                <Send className="w-4 h-4" /> Send Form
              </button>
            </div>

            <div className="flex justify-end gap-2 border-t border-surface-800 pt-4">
              <button onClick={() => onEditForm(form)} className="p-2 text-surface-400 hover:text-primary-400 hover:bg-surface-800 rounded-lg">
                <Edit2 className="w-4 h-4" />
              </button>
              <button onClick={() => onDeleteForm(form.id, form.title)} className="p-2 text-surface-400 hover:text-red-400 hover:bg-surface-800 rounded-lg">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
