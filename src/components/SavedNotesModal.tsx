import React, { useState, useEffect } from 'react';
import { SavedPlantNote } from '../types/index.ts';
import { Bookmark, Plus, Trash2, CheckCircle2, Share2, X, Check } from 'lucide-react';

interface SavedNotesProps {
  initialErrorCode?: string;
  onSelectCode?: (code: string) => void;
  onNotesCountChange?: (count: number) => void;
}

const STORAGE_KEY = 'weishaupt_plant_notes_v1';

export const SavedNotesModal: React.FC<SavedNotesProps> = ({
  initialErrorCode,
  onSelectCode,
  onNotesCountChange,
}) => {
  const [notes, setNotes] = useState<SavedPlantNote[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [
        {
          id: 'demo-1',
          customerOrPlant: 'Musterhaus Heizraum 1 (Fam. Weber)',
          date: new Date().toLocaleDateString('de-DE'),
          burnerModel: 'WL20A mit W-FM 25',
          errorCode: 'F21',
          notes: 'Flammenausfall morgens: Düsenfilter war mit Ölschlamm verklebt. Düse erneuert (Danfoss 0.60 60°S), Pumpendruck auf 12 bar justiert, KLC Fühler gereinigt (Signal jetzt 65 µA).',
          resolved: true,
        }
      ];
    } catch {
      return [];
    }
  });

  const [isAdding, setIsAdding] = useState<boolean>(!!initialErrorCode);
  const [customer, setCustomer] = useState<string>('');
  const [burner, setBurner] = useState<string>('Weishaupt WL10/20');
  const [code, setCode] = useState<string>(initialErrorCode || '');
  const [noteText, setNoteText] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (e) {
      console.error('Failed to save plant notes to localStorage', e);
    }
    onNotesCountChange?.(notes.length);
  }, [notes, onNotesCountChange]);

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer.trim() && !noteText.trim()) return;

    const newNote: SavedPlantNote = {
      id: 'note_' + Date.now(),
      customerOrPlant: customer.trim() || 'Kunde ohne Name',
      date: new Date().toLocaleDateString('de-DE'),
      burnerModel: burner.trim() || 'Weishaupt Brenner',
      errorCode: code.trim().toUpperCase() || '-',
      notes: noteText.trim(),
      resolved: false,
    };

    setNotes([newNote, ...notes]);
    setCustomer('');
    setNoteText('');
    setIsAdding(false);
  };

  const handleToggleResolved = (id: string) => {
    setNotes(notes.map((n) => n.id === id ? { ...n, resolved: !n.resolved } : n));
  };

  const handleDelete = (id: string) => {
    setNotes(notes.filter((n) => n.id !== id));
  };

  const handleCopyNote = async (n: SavedPlantNote) => {
    const text = `Servicebericht ${n.date} - ${n.customerOrPlant}\nBrenner: ${n.burnerModel} (Fehler: ${n.errorCode})\nStatus: ${n.resolved ? 'Erledigt' : 'Offen'}\nNotizen: ${n.notes}`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setCopiedId(n.id);
        setTimeout(() => setCopiedId((prev) => (prev === n.id ? null : prev)), 2000);
      }
    } catch (e) {
      console.error('Clipboard copy failed', e);
    }
  };

  const filteredNotes = notes.filter((n) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      n.customerOrPlant.toLowerCase().includes(q) ||
      n.burnerModel.toLowerCase().includes(q) ||
      n.errorCode.toLowerCase().includes(q) ||
      n.notes.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-amber-400" />
            Anlagen- & Servicenotizen
          </h2>
          <p className="text-[11px] text-slate-400">
            Wird offline im Telefonspeicher gesichert
          </p>
        </div>

        {!isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold shadow-sm transition active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Neuer Eintrag</span>
          </button>
        )}
      </div>

      {/* Add New Note Card */}
      {isAdding && (
        <form onSubmit={handleAddNote} className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-md space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="text-xs font-bold text-white">Neuen Servicebericht anlegen</span>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Kunde / Anlagenstandort
              </label>
              <input
                type="text"
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
                placeholder="z.B. Fa. Müller, Heizraum EG"
                required
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Fehlercode
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="z.B. F21"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Brennertyp / Feuerungsmanager
            </label>
            <input
              type="text"
              value={burner}
              onChange={(e) => setBurner(e.target.value)}
              placeholder="z.B. Weishaupt WL20 mit W-FM 25"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Befund, Messwerte & Behebung
            </label>
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Was wurde geprüft? Welche Teile getauscht? Öldruck, Rußzahl, KLC-Signal etc."
              required
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500 resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium hover:bg-slate-700"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold shadow-sm transition"
            >
              Speichern
            </button>
          </div>
        </form>
      )}

      {/* Search Input for notes */}
      {notes.length > 1 && (
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="In Notizen suchen..."
            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500"
          />
        </div>
      )}

      {/* Notes List */}
      <div className="space-y-3">
        {filteredNotes.map((note) => (
          <div
            key={note.id}
            className={`p-4 rounded-xl border transition ${
              note.resolved
                ? 'bg-slate-900/60 border-slate-800/80 text-slate-400'
                : 'bg-slate-900 border-slate-700/80 text-slate-200 shadow-sm'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white text-sm">
                    {note.customerOrPlant}
                  </span>
                  {note.errorCode && note.errorCode !== '-' && (
                    <button
                      onClick={() => onSelectCode && onSelectCode(note.errorCode)}
                      className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-red-950/80 text-red-400 border border-red-800/60 hover:bg-red-900/80"
                      title="Code im Handbuch anzeigen"
                    >
                      {note.errorCode}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                  <span>{note.burnerModel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{note.date}</span>
                </div>
              </div>

              {/* Status toggle & delete */}
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleToggleResolved(note.id)}
                  className={`p-1.5 rounded-lg border text-xs transition ${
                    note.resolved
                      ? 'bg-emerald-950/40 text-emerald-400 border-emerald-800/50'
                      : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                  }`}
                  title={note.resolved ? 'Als erledigt markiert' : 'Als erledigt abhaken'}
                >
                  <CheckCircle2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleCopyNote(note)}
                  className={`p-1.5 rounded-lg border text-xs transition flex items-center gap-1 ${
                    copiedId === note.id
                      ? 'border-emerald-700 bg-emerald-950/60 text-emerald-400'
                      : 'border-slate-700 bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                  title="Bericht kopieren"
                >
                  {copiedId === note.id ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Share2 className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => handleDelete(note.id)}
                  className="p-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-400 hover:text-red-400 transition"
                  title="Löschen"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="mt-2.5 text-xs text-slate-300 leading-relaxed whitespace-pre-line bg-slate-950/40 p-2.5 rounded-lg border border-slate-800/60">
              {note.notes}
            </p>
          </div>
        ))}

        {filteredNotes.length === 0 && (
          <div className="text-center py-12 rounded-xl bg-slate-900/40 border border-slate-800 p-6 text-xs text-slate-500">
            Noch keine Notizen vorhanden. Klicke auf „Neuer Eintrag“, um deinen ersten Servicebericht abzuspeichern.
          </div>
        )}
      </div>
    </div>
  );
};
