import React from 'react';
import { Users, Trash2 } from 'lucide-react';

interface EmailSubscribersListViewProps {
  subscribers: any[];
  onDeleteSubscriber: (id: string, email: string) => void;
}

export function EmailSubscribersListView({
  subscribers,
  onDeleteSubscriber,
}: EmailSubscribersListViewProps) {
  return (
    <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 flex flex-col h-full max-h-[800px]">
      <h3 className="text-xl font-bold mb-2 flex items-center gap-2">
        <Users className="w-5 h-5 text-primary-500" /> Subscribers ({subscribers.length})
      </h3>
      <p className="text-surface-400 text-sm mb-6">People opted-in to marketing emails.</p>
      
      <div className="flex-1 overflow-y-auto pr-2 space-y-2">
        {subscribers.length === 0 ? (
          <div className="text-center py-10 text-surface-500 border border-dashed border-surface-800 rounded-xl">
            No subscribers yet.
          </div>
        ) : (
          subscribers.map(sub => (
            <div key={sub.id} className="bg-surface-950 border border-surface-800 p-3 rounded-xl flex items-center justify-between group">
              <div className="overflow-hidden">
                <p className="font-medium text-sm truncate">{sub.email}</p>
                <p className="text-xs text-surface-500 mt-1">
                  Subscribed: {sub.createdAt?.toDate ? sub.createdAt.toDate().toLocaleDateString() : 'Recently'} 
                  {sub.source && ` via ${sub.source}`}
                </p>
              </div>
              <button 
                onClick={() => onDeleteSubscriber(sub.id, sub.email)}
                className="p-2 text-surface-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all shrink-0 ml-2"
                title="Remove Subscriber"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
