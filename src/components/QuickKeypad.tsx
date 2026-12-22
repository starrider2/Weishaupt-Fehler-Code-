import React from 'react';
import { Delete, X } from 'lucide-react';

interface QuickKeypadProps {
  value: string;
  onChange: (val: string) => void;
  onClear: () => void;
  onClose?: () => void;
}

export const QuickKeypad: React.FC<QuickKeypadProps> = ({
  value,
  onChange,
  onClear,
  onClose,
}) => {
  const handleKeyClick = (char: string) => {
    onChange(value + char);
  };

  const handleDelete = () => {
    if (value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const handleShortcut = (shortcut: string) => {
    onChange(shortcut);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 shadow-2xl max-w-sm mx-auto">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800/80">
        <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400">
          Schnellwahltastatur (Heizungskeller)
        </span>
        {onClose && (
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-md"
            title="Schließen"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Quick frequent shortcuts */}
      <div className="grid grid-cols-6 gap-1 mb-2">
        {['03h', 'Abh', '02h', '15h', 'F21', 'F64'].map((sc) => (
          <button
            key={sc}
            onClick={() => handleShortcut(sc)}
            className="py-1.5 px-1 text-[11px] font-bold rounded-lg bg-red-950/60 hover:bg-red-900/80 text-amber-300 border border-amber-800/40 active:scale-95 transition text-center font-mono"
          >
            {sc}
          </button>
        ))}
      </div>

      {/* Hex letter row for W-FM 25 (Abh, 0Fh, A1h, etc.) */}
      <div className="grid grid-cols-6 gap-1 mb-2">
        {['A', 'b', 'c', 'd', 'E', 'h'].map((letter) => (
          <button
            key={letter}
            onClick={() => handleKeyClick(letter)}
            className="py-1 text-xs font-bold rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700/50 active:scale-95 transition text-center font-mono"
            title={`Hex ${letter}`}
          >
            {letter}
          </button>
        ))}
      </div>

      {/* Standard Dialpad */}
      <div className="grid grid-cols-4 gap-1.5">
        {/* Row 1 */}
        <button
          onClick={() => handleKeyClick('F')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 font-extrabold text-base active:scale-95 transition shadow-sm border border-slate-700/60"
        >
          F
        </button>
        <button
          onClick={() => handleKeyClick('1')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-lg active:scale-95 transition shadow-sm border border-slate-700/60"
        >
          1
        </button>
        <button
          onClick={() => handleKeyClick('2')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-lg active:scale-95 transition shadow-sm border border-slate-700/60"
        >
          2
        </button>
        <button
          onClick={() => handleKeyClick('3')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-lg active:scale-95 transition shadow-sm border border-slate-700/60"
        >
          3
        </button>

        {/* Row 2 */}
        <button
          onClick={() => handleKeyClick('W')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 font-extrabold text-base active:scale-95 transition shadow-sm border border-slate-700/60"
        >
          W
        </button>
        <button
          onClick={() => handleKeyClick('4')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-lg active:scale-95 transition shadow-sm border border-slate-700/60"
        >
          4
        </button>
        <button
          onClick={() => handleKeyClick('5')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-lg active:scale-95 transition shadow-sm border border-slate-700/60"
        >
          5
        </button>
        <button
          onClick={() => handleKeyClick('6')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-lg active:scale-95 transition shadow-sm border border-slate-700/60"
        >
          6
        </button>

        {/* Row 3 */}
        <button
          onClick={() => handleShortcut('Blink')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-red-400 font-bold text-xs active:scale-95 transition shadow-sm border border-slate-700/60 flex items-center justify-center leading-tight"
        >
          Blink
        </button>
        <button
          onClick={() => handleKeyClick('7')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-lg active:scale-95 transition shadow-sm border border-slate-700/60"
        >
          7
        </button>
        <button
          onClick={() => handleKeyClick('8')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-lg active:scale-95 transition shadow-sm border border-slate-700/60"
        >
          8
        </button>
        <button
          onClick={() => handleKeyClick('9')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-lg active:scale-95 transition shadow-sm border border-slate-700/60"
        >
          9
        </button>

        {/* Row 4 */}
        <button
          onClick={onClear}
          className="h-11 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white font-bold text-xs active:scale-95 transition shadow-sm border border-slate-700/40"
        >
          CLR
        </button>
        <button
          onClick={() => handleKeyClick('0')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-lg active:scale-95 transition shadow-sm border border-slate-700/60"
        >
          0
        </button>
        <button
          onClick={() => handleKeyClick('h')}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-sm active:scale-95 transition shadow-sm border border-slate-700/60"
          title="Hex (z.B. 02h)"
        >
          h
        </button>
        <button
          onClick={handleDelete}
          className="h-11 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center active:scale-95 transition shadow-sm border border-slate-700/40"
          title="Löschen"
        >
          <Delete className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
