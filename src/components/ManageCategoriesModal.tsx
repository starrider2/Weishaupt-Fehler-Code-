import React, { useState } from 'react';
import { CustomCategoryItem } from '../types/index.ts';
import { Sliders, Plus, Trash2, X, Check, RotateCcw, Tag } from 'lucide-react';

interface ManageCategoriesModalProps {
  categories: CustomCategoryItem[];
  onSaveCategories: (newCategories: CustomCategoryItem[]) => void;
  onClose: () => void;
}

const DEFAULT_CATEGORIES_PRESET: CustomCategoryItem[] = [
  { id: 'w-fm-25', label: 'W-FM 25' },
  { id: 'w-fm-20', label: 'W-FM 20' },
  { id: 'w-fm-05-10', label: 'W-FM 05/10' },
  { id: 'w-fm-50-200', label: 'W-FM 50/100/200' },
  { id: 'wtc', label: 'WTC Brennwert' },
  { id: 'blinkcode', label: 'Blinkcodes' },
];

export const ManageCategoriesModal: React.FC<ManageCategoriesModalProps> = ({
  categories,
  onSaveCategories,
  onClose,
}) => {
  const [items, setItems] = useState<CustomCategoryItem[]>(() =>
    categories.map((c) => ({ ...c }))
  );
  const [newLabel, setNewLabel] = useState('');

  const handleUpdateLabel = (id: string, label: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, label } : item))
    );
  };

  const handleDelete = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLabel.trim();
    if (!trimmed) return;

    // Generate unique slug-like id
    const baseId = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    const uniqueId = `cat-${baseId}-${Date.now().toString().slice(-4)}`;

    setItems((prev) => [...prev, { id: uniqueId, label: trimmed }]);
    setNewLabel('');
  };

  const handleResetToDefaults = () => {
    setItems(DEFAULT_CATEGORIES_PRESET.map((c) => ({ ...c })));
  };

  const handleSave = () => {
    const valid = items
      .map((item) => ({ ...item, label: item.label.trim() }))
      .filter((item) => item.label.length > 0);
    onSaveCategories(valid);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl text-slate-100 flex flex-col my-auto max-h-[90vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-red-600/20 text-red-400 border border-red-500/30 flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Such-Kategorien anpassen</h2>
              <p className="text-[11px] text-slate-400">
                Buttons umbenennen, löschen oder neue Brenner-Systeme hinzufügen
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content list */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          <div className="space-y-2">
            <label className="block text-[11px] font-semibold uppercase text-slate-400">
              Vorhandene Filter-Buttons ({items.length})
            </label>
            {items.map((cat, idx) => (
              <div
                key={cat.id}
                className="flex items-center gap-2 bg-slate-950 p-2 rounded-xl border border-slate-800"
              >
                <div className="text-slate-500 text-xs font-mono w-5 text-center">
                  {idx + 1}.
                </div>
                <input
                  type="text"
                  value={cat.label}
                  onChange={(e) => handleUpdateLabel(cat.id, e.target.value)}
                  placeholder="Kategorie-Name..."
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-500 font-medium"
                />
                <button
                  type="button"
                  onClick={() => handleDelete(cat.id)}
                  className="p-1.5 text-slate-400 hover:text-red-400 rounded-lg hover:bg-slate-800 transition"
                  title="Kategorie löschen"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}

            {items.length === 0 && (
              <div className="text-center py-6 text-xs text-slate-400 bg-slate-950/60 rounded-xl border border-slate-800 p-4">
                Keine Kategorien vorhanden. Füge unten eine neue hinzu!
              </div>
            )}
          </div>

          {/* Form to add a new category */}
          <form onSubmit={handleAdd} className="space-y-2 pt-2 border-t border-slate-800/80">
            <label className="block text-[11px] font-semibold uppercase text-slate-400 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-red-400" />
              Neue Kategorie hinzufügen
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="z.B. W-FM 20, WM-L 10, Purflam..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-500"
              />
              <button
                type="submit"
                disabled={!newLabel.trim()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Hinzufügen</span>
              </button>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-slate-900/50">
          <button
            type="button"
            onClick={handleResetToDefaults}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Standard-Vorschläge</span>
            <span className="sm:hidden">Standard</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
            >
              Abbrechen
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-md transition active:scale-95"
            >
              <Check className="w-4 h-4" />
              <span>Speichern</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
