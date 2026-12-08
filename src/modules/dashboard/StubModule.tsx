import { Construction } from 'lucide-react';

export function StubModule({ title }: { title: string }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-surface-950 p-6">
      <div className="w-24 h-24 rounded-full bg-surface-900 border border-surface-800 flex items-center justify-center mb-6 shadow-xl">
        <Construction className="w-10 h-10 text-primary-500" />
      </div>
      <h2 className="text-3xl font-bold text-surface-100 mb-4">{title}</h2>
      <p className="text-surface-400 max-w-md text-center text-lg">
        This module is currently under construction and will be available in a future update.
      </p>
    </div>
  );
}
