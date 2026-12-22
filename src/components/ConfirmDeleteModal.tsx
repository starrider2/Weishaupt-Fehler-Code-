import React from 'react';
import { Trash2, X, AlertTriangle } from 'lucide-react';
import { ErrorCodeEntry } from '../types/index.ts';

interface ConfirmDeleteModalProps {
  entry: ErrorCodeEntry;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  entry,
  onConfirm,
  onCancel,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-red-900/60 shadow-2xl p-5 text-slate-100 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-600/20 text-red-400 border border-red-500/30 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Fehlercode löschen?</h3>
              <p className="text-[11px] text-slate-400">Sicherheitsabfrage</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Code info card */}
        <div className="bg-slate-950/80 rounded-xl p-3 border border-slate-800 space-y-1.5 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded font-mono font-extrabold text-amber-400 bg-amber-950/60 border border-amber-800/40 text-xs break-words">
              {entry.code}
            </span>
            {entry.diagnoseCode && (
              <span className="px-1.5 py-0.5 rounded font-mono font-bold text-amber-300 bg-amber-950/60 border border-amber-800/40 text-[10px]">
                Diag {entry.diagnoseCode}
              </span>
            )}
            <span className="font-semibold text-slate-400 text-[11px]">{entry.system}</span>
          </div>
          <p className="font-medium text-white line-clamp-2 pt-0.5">
            {entry.title}
          </p>
        </div>

        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-950/20 border border-amber-900/30 text-amber-300/90 text-xs">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p>
            Möchtest du diesen Fehlercode wirklich unwiderruflich aus deiner Datenbank löschen?
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition active:scale-95 text-center"
          >
            Nein, abbrechen
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs shadow-md transition active:scale-95 text-center flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Ja, löschen</span>
          </button>
        </div>
      </div>
    </div>
  );
};
