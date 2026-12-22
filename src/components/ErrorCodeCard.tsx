import React, { useState } from 'react';
import { ErrorCodeEntry } from '../types/index.ts';
import { 
  AlertTriangle, 
  CheckCircle2, 
  ChevronDown, 
  ChevronUp, 
  Gauge, 
  RotateCcw, 
  Wrench, 
  Bookmark, 
  Share2, 
  CheckSquare, 
  Square,
  Flame,
  Edit3,
  Sparkles,
  Layers,
  Trash2
} from 'lucide-react';

interface ErrorCodeCardProps {
  entry: ErrorCodeEntry;
  onOpenNotes?: (entry: ErrorCodeEntry) => void;
  onAskAI?: (entry: ErrorCodeEntry) => void;
  onEdit?: (entry: ErrorCodeEntry) => void;
  onDelete?: (entry: ErrorCodeEntry) => void;
  isOverridden?: boolean;
  defaultExpanded?: boolean;
}

export const ErrorCodeCard: React.FC<ErrorCodeCardProps> = ({
  entry,
  onOpenNotes,
  onAskAI,
  onEdit,
  onDelete,
  isOverridden = false,
  defaultExpanded = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [selectedDiagIndex, setSelectedDiagIndex] = useState<number | 'all'>(0);

  const toggleStep = (stepNumber: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setCompletedSteps((prev) => ({
      ...prev,
      [stepNumber]: !prev[stepNumber],
    }));
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const textToCopy = `Weishaupt Störung ${entry.code} (${entry.system}):\n${entry.title}\n\nUrsachen:\n- ${entry.causes.join('\n- ')}\n\nEntstörung:\n${entry.resetProcedure}`;
    
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onEdit) {
      onEdit(entry);
    }
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete) {
      onDelete(entry);
    }
  };

  const completedCount = Object.values(completedSteps).filter(Boolean).length;
  const totalSteps = entry.diagnosticSteps.length;
  const hasCustomEdits = isOverridden || entry.isCustom;

  return (
    <article className="rounded-xl bg-slate-900 border border-slate-800 shadow-sm overflow-hidden transition-all duration-200 hover:border-slate-700/80">
      {/* Header clickable to collapse/expand */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="p-3.5 sm:p-4 cursor-pointer select-none"
      >
        <div className="flex items-start justify-between gap-2.5 sm:gap-3">
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
            {/* Bold Error Code Box - Flexible & wraps to 2 lines for long codes on mobile */}
            <div className="flex flex-col items-center shrink-0 min-w-[65px] max-w-[100px] sm:max-w-[125px]">
              <div
                className={`w-full px-2 py-1.5 rounded-lg font-mono font-extrabold text-xs sm:text-sm text-center tracking-tight break-words leading-tight line-clamp-2 ${
                  entry.severity === 'kritisch'
                    ? 'bg-red-500/10 text-red-400 border border-red-500/30'
                    : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                }`}
                title={entry.code}
              >
                {entry.code}
              </div>
              {entry.diagnoseCode && (
                <div
                  className="mt-1 w-full text-[10px] font-mono font-bold text-amber-300 bg-amber-950/70 border border-amber-800/60 px-1 py-0.5 rounded text-center break-words leading-tight line-clamp-2"
                  title={`Diagnosecode(s): ${entry.diagnoseCode}`}
                >
                  Diag {entry.diagnoseCode}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              {/* Metadata */}
              <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-slate-400">
                <span className="font-semibold text-slate-300">{entry.system}</span>
                <span aria-hidden="true">·</span>
                <span>{entry.fuel}</span>
                {entry.burnerTypes.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[120px] sm:max-w-none">
                      {entry.burnerTypes.slice(0, 3).join(', ')}{entry.burnerTypes.length > 3 ? '…' : ''}
                    </span>
                  </>
                )}
                {hasCustomEdits && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-400 bg-sky-950/60 border border-sky-800/60 px-1.5 py-0.5 rounded">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>Angepasst</span>
                  </span>
                )}
              </div>

              <h2 className="text-sm sm:text-base font-bold text-white mt-1 leading-snug break-words">
                {entry.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0 pt-0.5">
            {onEdit && (
              <button
                type="button"
                onClick={handleEditClick}
                className="p-1.5 text-slate-400 hover:text-sky-400 hover:bg-slate-800 rounded-md transition"
                title="Fehlercode manuell bearbeiten"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={handleDeleteClick}
                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-950/40 rounded-md transition"
                title="Fehlercode löschen"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleShare}
              className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition"
              title="Fehlerdaten kopieren"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <div className="text-slate-400 p-1">
              {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </div>
          </div>
        </div>

        {/* Short description teaser */}
        <p className="mt-2 text-xs text-slate-300 leading-relaxed">
          {entry.description}
        </p>

        {copied && (
          <div className="mt-2 text-[11px] font-medium text-emerald-400 bg-emerald-950/40 border border-emerald-800/40 px-2 py-1 rounded inline-block">
            Fehlerbericht in Zwischenablage kopiert!
          </div>
        )}
      </div>

      {/* Expanded Details */}
      {isExpanded && (
        <div className="px-4 pb-4 pt-1 border-t border-slate-800/80 space-y-4">
          
          {/* W-FM 50 Diagnosecode-Möglichkeiten */}
          {entry.diagnosticOptions && entry.diagnosticOptions.length > 0 && (
            <div className="bg-slate-950/80 rounded-xl p-3.5 border border-amber-900/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 uppercase tracking-wider">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <span>Diagnosecode-Möglichkeiten ({entry.diagnosticOptions.length} Varianten)</span>
                </div>
                <span className="text-[10px] text-amber-400/90 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800/40 font-mono">
                  W-FM 50 / 100
                </span>
              </div>

              <p className="text-[11px] text-slate-300 leading-relaxed">
                Am Brenner werden für Fehler <strong className="text-white">{entry.code}</strong> je nach Ursache unterschiedliche Diagnosecodes angezeigt:
              </p>

              {/* Selector buttons for the diagnostic options */}
              <div className="flex flex-wrap gap-1.5">
                {entry.diagnosticOptions.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedDiagIndex(idx);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition flex items-center gap-1.5 ${
                      selectedDiagIndex === idx
                        ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-400/60'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                    }`}
                  >
                    <span>Diag {opt.code}</span>
                  </button>
                ))}
                {entry.diagnosticOptions.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedDiagIndex('all');
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                      selectedDiagIndex === 'all'
                        ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-400/60'
                        : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                    }`}
                  >
                    Alle {entry.diagnosticOptions.length} anzeigen
                  </button>
                )}
              </div>

              {/* Selected Option Detail View */}
              {selectedDiagIndex !== 'all' ? (
                (() => {
                  const currentOpt = entry.diagnosticOptions[typeof selectedDiagIndex === 'number' ? selectedDiagIndex : 0] || entry.diagnosticOptions[0];
                  return (
                    <div className="bg-slate-900/90 rounded-lg p-3 border border-amber-500/30 space-y-2.5 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-amber-400 bg-amber-950/70 border border-amber-800/60 px-2 py-0.5 rounded">
                          Diagnosecode: {currentOpt.code}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Möglichkeit {Number(selectedDiagIndex) + 1} von {entry.diagnosticOptions.length}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          Konkrete Ursache zu Diagnose {currentOpt.code}:
                        </div>
                        <p className="text-xs text-white font-medium pl-2 border-l-2 border-amber-500">
                          {currentOpt.cause || 'Ursache laut Weishaupt-Handbuch prüfen'}
                        </p>
                      </div>

                      <div className="space-y-1 pt-1">
                        <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          Konkrete Behebung & Prüfung:
                        </div>
                        <p className="text-xs text-slate-200 pl-2 border-l-2 border-emerald-500">
                          {currentOpt.remedy || 'Prüfschritte laut Weishaupt-Handbuch ausführen'}
                        </p>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="space-y-2">
                  {entry.diagnosticOptions.map((opt, idx) => (
                    <div key={idx} className="bg-slate-900/90 rounded-lg p-3 border border-slate-800 space-y-1.5 text-xs">
                      <div className="font-mono font-bold text-amber-400">
                        Diagnosecode {opt.code}
                      </div>
                      <div className="text-slate-300">
                        <strong className="text-slate-400 font-semibold">Ursache:</strong> {opt.cause}
                      </div>
                      <div className="text-slate-300">
                        <strong className="text-slate-400 font-semibold">Behebung:</strong> {opt.remedy}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="text-[10px] text-slate-400 flex items-center gap-1.5 pt-1 border-t border-slate-900">
                <span className="text-amber-400 font-bold">W-FM 50 Tipp:</span>
                <span>Am Display die Entstörtaste ca. 1 Sekunde kurz antippen, um den Diagnosecode (z.B. 01, 02) abzulesen.</span>
              </div>
            </div>
          )}

          {/* Causes List */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              Mögliche Ursachen (Übersicht)
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-300 pl-1">
              {entry.causes.map((cause, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-red-400 font-bold mt-0.5">•</span>
                  <span>{cause}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Diagnostic Steps with interactive checkboxes */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Schritt-für-Schritt Prüfanleitung
              </h3>
              <span className="text-[11px] text-slate-400 font-medium">
                {completedCount} von {totalSteps} erledigt
              </span>
            </div>

            <div className="space-y-2">
              {entry.diagnosticSteps.map((diag) => {
                const isChecked = !!completedSteps[diag.step];
                return (
                  <div
                    key={diag.step}
                    onClick={(e) => toggleStep(diag.step, e)}
                    className={`p-3 rounded-lg border text-xs cursor-pointer transition select-none ${
                      isChecked
                        ? 'bg-slate-950/60 border-slate-800 text-slate-500 line-through'
                        : 'bg-slate-800/40 border-slate-700/60 text-slate-200 hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        className="mt-0.5 text-slate-400 hover:text-white shrink-0"
                      >
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-500" />
                        )}
                      </button>
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-300">
                            Schritt {diag.step}
                          </span>
                          {diag.toolNeeded && (
                            <span className="text-[10px] text-slate-400">
                              Werkzeug: {diag.toolNeeded}
                            </span>
                          )}
                        </div>
                        <p className={isChecked ? 'text-slate-500' : 'text-slate-200'}>
                          {diag.instruction}
                        </p>
                        {diag.expectedValue && (
                          <div className="text-[11px] text-amber-300/90 font-mono pt-0.5">
                            Sollwert: {diag.expectedValue}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Target Measurements Table if present */}
          {entry.measurements && entry.measurements.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-2">
                <Gauge className="w-3.5 h-3.5 text-sky-400" />
                Wichtige Prüf- & Messwerte
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/40">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-800/60 text-slate-400 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2">Parameter</th>
                      <th className="px-3 py-2">Sollwert</th>
                      <th className="px-3 py-2">Hinweis</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {entry.measurements.map((m, idx) => (
                      <tr key={idx} className="hover:bg-slate-800/30">
                        <td className="px-3 py-2 font-medium text-slate-300">{m.parameter}</td>
                        <td className="px-3 py-2 font-mono font-bold text-amber-400">{m.expected}</td>
                        <td className="px-3 py-2 text-slate-400">{m.note || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Reset Procedure */}
          <div className="p-3 rounded-lg bg-red-950/20 border border-red-900/40 text-xs">
            <h4 className="font-bold text-red-300 flex items-center gap-1.5 mb-1">
              <RotateCcw className="w-3.5 h-3.5 text-red-400" />
              Entstörung & Reset-Vorgehen
            </h4>
            <p className="text-slate-300 leading-relaxed">
              {entry.resetProcedure}
            </p>
          </div>

          {/* Spare Parts */}
          {entry.spareParts && entry.spareParts.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-1.5">
                <Wrench className="w-3.5 h-3.5 text-slate-400" />
                Häufig benötigte Ersatzteile
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {entry.spareParts.map((sp, idx) => (
                  <span
                    key={idx}
                    className="text-xs bg-slate-800/90 text-slate-300 px-2.5 py-1 rounded-md border border-slate-700/60"
                  >
                    {sp}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Bottom Action Buttons */}
          <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-slate-800/60">
            {onOpenNotes && (
              <button
                onClick={() => onOpenNotes(entry)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
              >
                <Bookmark className="w-3.5 h-3.5 text-amber-400" />
                <span>Notiz zur Anlage</span>
              </button>
            )}

            {onEdit && (
              <button
                type="button"
                onClick={handleEditClick}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium transition"
              >
                <Edit3 className="w-3.5 h-3.5 text-sky-400" />
                <span>Bearbeiten</span>
              </button>
            )}

            {onDelete && (
              <button
                type="button"
                onClick={handleDeleteClick}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-950/60 text-slate-400 hover:text-red-300 border border-slate-700/60 hover:border-red-900/50 text-xs font-medium transition"
                title="Fehlercode löschen"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Löschen</span>
              </button>
            )}

            {onAskAI && (
              <button
                onClick={() => onAskAI(entry)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-800/60 text-xs font-medium transition ml-auto"
              >
                <Flame className="w-3.5 h-3.5 text-red-400" />
                <span>KI-Meister befragen</span>
              </button>
            )}
          </div>

        </div>
      )}
    </article>
  );
};
