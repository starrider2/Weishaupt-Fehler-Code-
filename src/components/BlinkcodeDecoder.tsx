import React, { useState, useEffect } from 'react';
import { ErrorCodeEntry } from '../types/index.ts';
import { ErrorCodeCard } from './ErrorCodeCard.tsx';
import { Play, Pause, RotateCcw, HelpCircle, Radio, Plus, Trash2, AlertCircle, Edit3 } from 'lucide-react';

interface BlinkcodeDecoderProps {
  allCodes?: ErrorCodeEntry[];
  onOpenNotes?: (entry: ErrorCodeEntry) => void;
  onAskAI?: (entry: ErrorCodeEntry) => void;
  onEdit?: (entry: ErrorCodeEntry) => void;
  onDelete?: (entry: ErrorCodeEntry) => void;
  onCreateBlinkEntry?: (blinkCount: number) => void;
}

const DEFAULT_BLINKS = [2, 3, 4, 5, 6, 7, 8, 10, 12, 14];
const BLINK_STORAGE_KEY = 'weishaupt_custom_blink_counts_v1';

export const BlinkcodeDecoder: React.FC<BlinkcodeDecoderProps> = ({
  allCodes = [],
  onOpenNotes,
  onAskAI,
  onEdit,
  onDelete,
  onCreateBlinkEntry,
}) => {
  // Configurable blink counts stored in localStorage
  const [availableBlinks, setAvailableBlinks] = useState<number[]>(() => {
    try {
      const stored = localStorage.getItem(BLINK_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_BLINKS;
  });

  const [selectedBlinks, setSelectedBlinks] = useState<number>(availableBlinks[0] || 2);
  const [tapCount, setTapCount] = useState<number>(0);
  const [lastTapTime, setLastTapTime] = useState<number>(0);
  const [isSimulating, setIsSimulating] = useState<boolean>(true);
  const [ledActive, setLedActive] = useState<boolean>(false);
  const [showAddInput, setShowAddInput] = useState<boolean>(false);
  const [newBlinkInput, setNewBlinkInput] = useState<string>('');
  const [blinkToDelete, setBlinkToDelete] = useState<number | null>(null);

  // Save custom blink counts to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(BLINK_STORAGE_KEY, JSON.stringify(availableBlinks));
    } catch (e) {
      console.error('Failed to save custom blink counts', e);
    }
  }, [availableBlinks]);

  // Find corresponding error code entry from allCodes
  const selectedEntry = allCodes.find(
    (e) =>
      e.blinkCount === selectedBlinks ||
      (e.systemCategory === 'blinkcode' &&
        (e.code.toLowerCase().includes(`${selectedBlinks}x`) ||
          e.title.toLowerCase().includes(`${selectedBlinks}x`)))
  );

  const handleAddBlinkCount = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(newBlinkInput.trim(), 10);
    if (!isNaN(num) && num > 0 && num <= 50) {
      if (!availableBlinks.includes(num)) {
        const sorted = [...availableBlinks, num].sort((a, b) => a - b);
        setAvailableBlinks(sorted);
        setSelectedBlinks(num);
      } else {
        setSelectedBlinks(num);
      }
      setNewBlinkInput('');
      setShowAddInput(false);
    }
  };

  const handleRequestDeleteBlinkCount = (countToDelete: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (availableBlinks.length <= 1) return;
    setBlinkToDelete(countToDelete);
  };

  const handleConfirmDelete = () => {
    if (blinkToDelete === null) return;
    const countToDelete = blinkToDelete;
    const filtered = availableBlinks.filter((b) => b !== countToDelete);
    setAvailableBlinks(filtered);
    if (selectedBlinks === countToDelete) {
      setSelectedBlinks(filtered[0] || 2);
    }
    setBlinkToDelete(null);
  };

  const handleCancelDelete = () => {
    setBlinkToDelete(null);
  };

  // Tap-to-count functionality
  const handleTap = () => {
    const now = Date.now();
    if (now - lastTapTime > 3000) {
      setTapCount(1);
    } else {
      const nextCount = tapCount + 1;
      setTapCount(nextCount);
      if (availableBlinks.includes(nextCount)) {
        setSelectedBlinks(nextCount);
      }
    }
    setLastTapTime(now);
  };

  const handleResetTap = () => {
    setTapCount(0);
    setLastTapTime(0);
  };

  // Realistic LED blink simulator for selected blink count
  useEffect(() => {
    if (!isSimulating) {
      setLedActive(false);
      return;
    }

    let isMounted = true;
    let currentBlink = 0;
    let timeoutId: NodeJS.Timeout;

    const runBlinkCycle = () => {
      if (!isMounted) return;

      if (currentBlink < selectedBlinks) {
        setLedActive(true);
        currentBlink++;
        timeoutId = setTimeout(() => {
          if (!isMounted) return;
          setLedActive(false);
          timeoutId = setTimeout(runBlinkCycle, 350);
        }, 350);
      } else {
        currentBlink = 0;
        timeoutId = setTimeout(runBlinkCycle, 2600);
      }
    };

    runBlinkCycle();

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [selectedBlinks, isSimulating]);

  return (
    <div className="space-y-4">
      {/* Interactive LED & Rhythm Comparison Box */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 shadow-lg text-slate-100">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-red-500 animate-pulse" />
              Blinkcode-Decoder (Entstörtaste)
            </h2>
            <p className="text-[11px] text-slate-400">
              Für Brenner ohne Display (W-FM 05/10, WL5, purflam)
            </p>
          </div>

          <button
            onClick={() => setIsSimulating(!isSimulating)}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-300 hover:text-white text-xs border border-slate-700/60"
          >
            {isSimulating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="text-[11px]">{isSimulating ? 'Stopp' : 'Simulation'}</span>
          </button>
        </div>

        {/* Realistic Brenner Entstörtaste Display */}
        <div className="py-6 flex flex-col items-center justify-center">
          <div className="relative">
            <div className="w-24 h-24 rounded-full bg-slate-800 border-4 border-slate-700/80 flex items-center justify-center shadow-inner">
              <div
                className={`w-16 h-16 rounded-full transition-all duration-150 flex items-center justify-center ${
                  ledActive
                    ? 'bg-red-500 shadow-[0_0_35px_rgba(239,68,68,0.9)] scale-105 border-2 border-red-300'
                    : 'bg-red-950/80 border-2 border-red-900/60'
                }`}
              >
                <span className={`text-[11px] font-extrabold tracking-wider ${
                  ledActive ? 'text-white' : 'text-red-600/70'
                }`}>
                  RESET
                </span>
              </div>
            </div>
          </div>

          <p className="mt-3 text-xs font-mono text-slate-300">
            Aktuelles Muster: <span className="font-bold text-red-400">{selectedBlinks}x Blinken</span> + Pause
          </p>
        </div>

        {/* Tap Counter for technicians looking at burner */}
        <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-300 font-medium">
              Blinktakt am Brenner mitzählen:
            </span>
            {tapCount > 0 && (
              <button
                onClick={handleResetTap}
                className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Zurücksetzen
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleTap}
              className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2"
            >
              <span className="w-3 h-3 rounded-full bg-white animate-ping" />
              <span>Hier tippen bei jedem Aufblinken {tapCount > 0 && `(${tapCount})`}</span>
            </button>
          </div>
          <p className="text-[10px] text-slate-400 text-center">
            Tippe im Rhythmus der roten Lampe. Pause &gt; 3 Sekunden startet neuen Zählvorgang.
          </p>
        </div>

        {/* Quick Blink count selector pills with custom add/delete support */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-semibold text-slate-400">
              Blink-Anzahl wählen ({availableBlinks.length} Takt-Muster):
            </div>
            <button
              onClick={() => setShowAddInput(!showAddInput)}
              className="text-xs text-red-400 hover:text-red-300 font-semibold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Zahl hinzufügen</span>
            </button>
          </div>

          {showAddInput && (
            <form onSubmit={handleAddBlinkCount} className="mb-3 flex items-center gap-2 bg-slate-950 p-2 rounded-xl border border-slate-800">
              <span className="text-xs text-slate-400">Neue Blink-Anzahl:</span>
              <input
                type="number"
                min="1"
                max="50"
                value={newBlinkInput}
                onChange={(e) => setNewBlinkInput(e.target.value)}
                placeholder="z.B. 1, 9, 11, 15..."
                className="w-24 bg-slate-900 border border-slate-800 rounded px-2.5 py-1 text-xs text-white font-bold focus:outline-none focus:ring-1 focus:ring-red-500"
                autoFocus
              />
              <button
                type="submit"
                className="px-3 py-1 rounded bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
              >
                Hinzufügen
              </button>
              <button
                type="button"
                onClick={() => setShowAddInput(false)}
                className="text-slate-400 hover:text-white text-xs px-1"
              >
                Abbrechen
              </button>
            </form>
          )}

          <div className="flex flex-wrap gap-1.5">
            {availableBlinks.map((b) => (
              <div key={b} className="relative group">
                <button
                  onClick={() => {
                    setSelectedBlinks(b);
                    setTapCount(b);
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                    selectedBlinks === b
                      ? 'bg-red-600 text-white shadow-md ring-2 ring-red-400/50'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  <span>{b}x</span>
                  {availableBlinks.length > 1 && (
                    <span
                      onClick={(e) => handleRequestDeleteBlinkCount(b, e)}
                      className="opacity-40 hover:opacity-100 hover:text-red-300 ml-0.5 text-xs font-bold px-1 rounded hover:bg-red-950/60 transition"
                      title={`${b}x löschen`}
                    >
                      ×
                    </span>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Instruction on how to trigger blink code */}
        <div className="mt-4 p-3 rounded-xl bg-slate-800/40 border border-slate-700/40 text-xs text-slate-300 space-y-1">
          <div className="font-semibold text-amber-300 flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
            Wie wird der Blinkcode aktiviert?
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            1. Brenner geht auf Störung (rote Entstörtaste leuchtet dauerhaft).<br />
            2. Entstörtaste <strong>länger als 5 Sekunden</strong> gedrückt halten.<br />
            3. Die Leuchte erlischt kurz und beginnt im Intervall rot zu blinken.<br />
            4. Anzahl der Blinkimpulse vor der langen Pause zählen.
          </p>
        </div>
      </div>

      {/* Render detailed diagnostic card for the selected blink code */}
      {selectedEntry ? (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            Diagnose für {selectedEntry.code}
          </div>
          <ErrorCodeCard
            entry={selectedEntry}
            onOpenNotes={onOpenNotes}
            onAskAI={onAskAI}
            onEdit={onEdit}
            onDelete={onDelete}
            defaultExpanded={true}
          />
        </div>
      ) : (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
          <div>
            <h3 className="text-sm font-bold text-white">
              Noch keine Diagnose für {selectedBlinks}x Blinken hinterlegt
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
              Du kannst diesen Blinkcode jetzt mit deinen eigenen Ursachen und Prüfschritten aus der Weishaupt-Anleitung anlegen.
            </p>
          </div>
          <button
            onClick={() => {
              if (onCreateBlinkEntry) {
                onCreateBlinkEntry(selectedBlinks);
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-md transition active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Diagnose für {selectedBlinks}x Blinken anlegen</span>
          </button>
        </div>
      )}

      {/* Bestätigungs-Dialog: Wollen Sie wirklich löschen? */}
      {blinkToDelete !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-950/70 border border-red-800/50 text-red-400 flex items-center justify-center shrink-0 mt-0.5">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">Blinkcode-Zahl löschen</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Wollen Sie die Zahl <strong className="text-amber-400 font-mono font-bold">{blinkToDelete}x Blinken</strong> wirklich löschen?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={handleCancelDelete}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 text-xs font-semibold transition"
              >
                Nein
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 text-white text-xs font-bold transition shadow-md"
              >
                Ja
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
