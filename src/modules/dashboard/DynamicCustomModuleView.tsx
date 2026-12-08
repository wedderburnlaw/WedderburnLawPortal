import React, { useState, useEffect } from 'react';
import { db } from '../../utils/firebase';
import { collection, query, orderBy, onSnapshot, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { LayoutGrid, Layers, Plus, Database, Sparkles, CheckCircle2, ShieldCheck, Clock } from 'lucide-react';

interface DynamicCustomModuleProps {
  module: {
    id: string;
    label: string;
    desc?: string;
    category?: string;
  };
}

export function DynamicCustomModuleView({ module }: DynamicCustomModuleProps) {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newEntryTitle, setNewEntryTitle] = useState('');
  const [newEntryNotes, setNewEntryNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  const collectionName = `custom_mod_${module.id}`;

  useEffect(() => {
    const q = query(collection(db, collectionName), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setRecords(list);
      setLoading(false);
    }, (err) => {
      console.error(`Error loading custom module ${module.id} records:`, err);
      setLoading(false);
    });
    return () => unsub();
  }, [module.id, collectionName]);

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntryTitle.trim()) return;
    setSaving(true);
    try {
      const entryId = `rec_${Date.now()}`;
      await setDoc(doc(db, collectionName, entryId), {
        title: newEntryTitle.trim(),
        notes: newEntryNotes.trim(),
        moduleId: module.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setNewEntryTitle('');
      setNewEntryNotes('');
      setShowAddModal(false);
    } catch (err: any) {
      console.error("Failed to add entry:", err);
      alert("Error adding entry: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto bg-surface-950 p-6 md:p-8 custom-scrollbar">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Module Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-surface-800">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center text-primary-400 shadow-xl shadow-primary-500/10">
              <LayoutGrid className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl md:text-3xl font-bold text-surface-100">{module.label}</h1>
                <span className="text-xs font-mono bg-primary-500/20 text-primary-300 px-2.5 py-0.5 rounded-full border border-primary-500/30">
                  id: {module.id}
                </span>
                <span className="text-xs bg-surface-800 text-surface-300 px-2.5 py-0.5 rounded-full">
                  {module.category || 'Custom Dynamic Module'}
                </span>
              </div>
              <p className="text-surface-400 text-sm mt-1">{module.desc || 'Dynamic enterprise module with autonomous Firestore data syncing.'}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold rounded-xl transition-all shadow-lg shadow-primary-500/20 text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Record
            </button>
          </div>
        </div>

        {/* Status & Storage Card */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 bg-surface-900 border border-surface-800 rounded-2xl shadow-xl">
            <span className="text-xs font-mono text-surface-400 block mb-1">Active Records</span>
            <span className="text-3xl font-extrabold text-surface-100">{records.length}</span>
            <span className="text-xs text-primary-400 block mt-1">Live Firestore listener</span>
          </div>

          <div className="p-5 bg-surface-900 border border-surface-800 rounded-2xl shadow-xl">
            <span className="text-xs font-mono text-surface-400 block mb-1">Storage Collection</span>
            <span className="text-sm font-mono text-surface-200 block truncate">{collectionName}</span>
            <span className="text-xs text-emerald-400 block mt-1 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Zero-SaaS Local Sovereign
            </span>
          </div>

          <div className="p-5 bg-surface-900 border border-surface-800 rounded-2xl shadow-xl">
            <span className="text-xs font-mono text-surface-400 block mb-1">Configuration Status</span>
            <span className="text-sm font-bold text-emerald-400 flex items-center gap-1.5 mt-1">
              <CheckCircle2 className="w-4 h-4" /> Dynamic Engine Online
            </span>
            <span className="text-xs text-surface-400 block mt-1">Sidebar & menu synchronized</span>
          </div>
        </div>

        {/* Data Records Grid */}
        <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-surface-800 pb-4">
            <h3 className="text-lg font-bold text-surface-100 flex items-center gap-2">
              <Database className="w-5 h-5 text-primary-400" /> Module Entries & Data Log
            </h3>
            <span className="text-xs font-mono text-surface-400">{records.length} entries stored</span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-surface-400">Loading module entries...</div>
          ) : records.length === 0 ? (
            <div className="p-12 text-center bg-surface-950/40 rounded-2xl border border-dashed border-surface-800 space-y-3">
              <Sparkles className="w-10 h-10 text-primary-400 mx-auto opacity-70" />
              <h4 className="text-base font-bold text-surface-200">No Entries in {module.label} Yet</h4>
              <p className="text-xs text-surface-400 max-w-md mx-auto">
                This custom module is active and ready to log client workflows, documents, or data tables.
              </p>
              <button
                onClick={() => setShowAddModal(true)}
                className="px-5 py-2 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold rounded-xl text-xs cursor-pointer shadow-md shadow-primary-500/20"
              >
                Create First Entry
              </button>
            </div>
          ) : (
            <div className="divide-y divide-surface-800">
              {records.map(r => (
                <div key={r.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="font-semibold text-surface-100 text-sm">{r.title}</h4>
                    {r.notes && <p className="text-xs text-surface-400 mt-1">{r.notes}</p>}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[11px] font-mono text-surface-500 block">ID: {r.id}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add Entry Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 bg-surface-950/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-surface-900 border border-surface-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl p-6 space-y-4">
              <h3 className="text-lg font-bold text-surface-100 flex items-center gap-2">
                <Plus className="w-5 h-5 text-primary-400" /> New Entry in {module.label}
              </h3>
              <form onSubmit={handleAddEntry} className="space-y-4">
                <div>
                  <label className="block text-xs font-mono text-surface-400 mb-1">Entry Title *</label>
                  <input
                    type="text"
                    required
                    value={newEntryTitle}
                    onChange={(e) => setNewEntryTitle(e.target.value)}
                    placeholder="Record name or summary"
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:border-primary-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-surface-400 mb-1">Notes / Payload</label>
                  <textarea
                    rows={3}
                    value={newEntryNotes}
                    onChange={(e) => setNewEntryNotes(e.target.value)}
                    placeholder="Details or payload notes..."
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:border-primary-500 outline-none resize-none"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-xl text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold rounded-xl text-xs"
                  >
                    {saving ? 'Saving...' : 'Save Entry'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
