import React, { useState } from 'react';
import { ErrorCodeEntry, DiagnosticStep, CustomCategoryItem } from '../types/index.ts';
import { normalizeErrorCode, getNormalizedSearchKey } from '../utils/codeNormalization.ts';
import { Edit3, Check, X, RotateCcw, Plus, Trash2, PlusCircle } from 'lucide-react';

interface EditErrorCodeModalProps {
  entry: ErrorCodeEntry;
  onSave: (updatedEntry: ErrorCodeEntry) => void;
  onResetToDefault?: (id: string) => void;
  onDelete?: (entry: ErrorCodeEntry) => void;
  isModified?: boolean;
  availableCategories?: CustomCategoryItem[];
  onClose: () => void;
}

export const EditErrorCodeModal: React.FC<EditErrorCodeModalProps> = ({
  entry,
  onSave,
  onResetToDefault,
  onDelete,
  isModified = false,
  availableCategories = [],
  onClose,
}) => {
  const isNewCode = !entry.code || entry.id.startsWith('manual_');
  const [code, setCode] = useState(entry.code || '');
  const [subCode, setSubCode] = useState(entry.subCode || '');
  const [diagnoseCode, setDiagnoseCode] = useState(entry.diagnoseCode || '');
  const [title, setTitle] = useState(entry.title || '');
  const [systemCategory, setSystemCategory] = useState<string>(
    entry.systemCategory || (availableCategories[0]?.id || 'w-fm-25')
  );
  const [system, setSystem] = useState(entry.system || availableCategories[0]?.label || 'W-FM 25');
  const [blinkCount, setBlinkCount] = useState<number | string>(entry.blinkCount ?? '');
  const [fuel, setFuel] = useState(entry.fuel || 'Öl/Gas');
  const [description, setDescription] = useState(entry.description || '');
  const [causesText, setCausesText] = useState((entry.causes || []).join('\n'));
  const [steps, setSteps] = useState<DiagnosticStep[]>(
    entry.diagnosticSteps && entry.diagnosticSteps.length > 0
      ? entry.diagnosticSteps
      : [{ step: 1, instruction: '' }]
  );
  const [resetProcedure, setResetProcedure] = useState(entry.resetProcedure || 'Entstörtaste 1 Sekunde drücken.');
  const [sparePartsText, setSparePartsText] = useState((entry.spareParts || []).join(', '));

  const handleCategorySelect = (selectedId: string) => {
    setSystemCategory(selectedId);
    const found = availableCategories.find((c) => c.id === selectedId);
    if (found) {
      setSystem(found.label);
    }
  };

  const handleStepChange = (index: number, text: string, expectedVal?: string) => {
    const updated = [...steps];
    updated[index] = {
      ...updated[index],
      instruction: text,
      expectedValue: expectedVal !== undefined ? expectedVal : updated[index].expectedValue,
    };
    setSteps(updated);
  };

  const handleAddStep = () => {
    setSteps([...steps, { step: steps.length + 1, instruction: '' }]);
  };

  const handleRemoveStep = (index: number) => {
    if (steps.length <= 1) return;
    const filtered = steps.filter((_, i) => i !== index).map((s, idx) => ({
      ...s,
      step: idx + 1,
    }));
    setSteps(filtered);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const causes = causesText
      .split('\n')
      .map((c) => c.trim())
      .filter(Boolean);

    const validSteps = steps
      .filter((s) => s.instruction.trim().length > 0)
      .map((s, idx) => ({
        step: idx + 1,
        instruction: s.instruction.trim(),
        expectedValue: s.expectedValue?.trim() || undefined,
      }));

    const spareParts = sparePartsText
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);

    const parsedBlinkCount = blinkCount !== '' && !isNaN(Number(blinkCount))
      ? Number(blinkCount)
      : undefined;

    const norm = normalizeErrorCode(code);
    const normKey = getNormalizedSearchKey(norm);

    const updated: ErrorCodeEntry = {
      ...entry,
      id: entry.id || `custom-${normKey.replace(/[^a-z0-9]/gi, '_')}-${Date.now()}`,
      code: norm,
      subCode: subCode.trim() ? getNormalizedSearchKey(subCode) : normKey,
      diagnoseCode: diagnoseCode.trim() || undefined,
      diagnosticOptions: entry.diagnosticOptions,
      title: title.trim(),
      system: system.trim() || 'Weishaupt',
      systemCategory: systemCategory || 'allgemein',
      fuel: fuel as any,
      description: description.trim(),
      causes: causes.length > 0 ? causes : ['Ursache noch nicht näher spezifiziert'],
      diagnosticSteps: validSteps.length > 0 ? validSteps : [{ step: 1, instruction: 'Sichtprüfung durchführen' }],
      resetProcedure: resetProcedure.trim() || 'Entstörtaste drücken.',
      spareParts: spareParts.length > 0 ? spareParts : undefined,
      blinkCount: parsedBlinkCount,
      isCustom: true,
    };

    onSave(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl text-slate-100 max-h-[90vh] flex flex-col my-auto">
        {/* Modal Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              isNewCode 
                ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30' 
                : 'bg-red-600/20 text-red-400 border border-red-500/30'
            }`}>
              {isNewCode ? <PlusCircle className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {isNewCode ? 'Fehlercode per Hand anlegen' : 'Fehlercode bearbeiten'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isNewCode
                  ? 'Erfasse Fehlercode, Diagnosecode, Ursache und Prüfschritte manuell'
                  : 'Passe Titel, Ursachen, Diagnosecode und Prüfschritte an deine Praxiserfahrung an'}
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

        {/* Modal Body - Scrollable */}
        <form onSubmit={handleSubmit} className="p-4 overflow-y-auto space-y-4 flex-1 scrollbar-thin scrollbar-thumb-slate-700">
          {/* Code & System Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
                Fehlercode (2-zeilig)
              </label>
              <textarea
                rows={2}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                placeholder="z.B. F28&#10;oder 03h"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono font-bold focus:outline-none focus:ring-1 focus:ring-red-500 resize-none leading-tight"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-amber-400 mb-1">
                Diagnosecode (2-zeilig)
              </label>
              <textarea
                rows={2}
                value={diagnoseCode}
                onChange={(e) => setDiagnoseCode(e.target.value)}
                placeholder="z.B. 01, 02&#10;(W-FM 50)"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-amber-300 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-red-500 resize-none leading-tight"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
                Untercode
              </label>
              <input
                type="text"
                value={subCode}
                onChange={(e) => setSubCode(e.target.value)}
                placeholder="z.B. 28"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-white font-mono focus:outline-none focus:ring-1 focus:ring-red-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
                Kategorie / System
              </label>
              <select
                value={systemCategory}
                onChange={(e) => handleCategorySelect(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-500 font-medium"
              >
                {availableCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
                {!availableCategories.some((c) => c.id === systemCategory) && (
                  <option value={systemCategory}>
                    {system || systemCategory}
                  </option>
                )}
                <option value="blinkcode">Blinkcode</option>
              </select>
            </div>
          </div>

          {/* Conditional Blink Count input if Blinkcode is selected */}
          {(systemCategory === 'blinkcode' || system.toLowerCase().includes('blink')) && (
            <div className="bg-red-950/20 border border-red-900/40 p-2.5 rounded-lg">
              <label className="block text-[10px] font-bold uppercase text-red-300 mb-1">
                Anzahl der Blink-Impulse (Blinktakt)
              </label>
              <input
                type="number"
                min="1"
                max="30"
                value={blinkCount}
                onChange={(e) => setBlinkCount(e.target.value)}
                placeholder="z.B. 2, 5, 8, 14..."
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:ring-1 focus:ring-red-500 font-bold"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Wird direkt mit dem Blinkcode-Decoder synchronisiert.
              </p>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
              Fehlerbezeichnung / Klartext
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-500 font-semibold"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
              Fehlerbeschreibung
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-500 resize-none"
            />
          </div>

          {/* Causes */}
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
              Mögliche Ursachen (eine Ursache pro Zeile)
            </label>
            <textarea
              rows={3}
              value={causesText}
              onChange={(e) => setCausesText(e.target.value)}
              placeholder="Eine Ursache pro Zeile..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-500 resize-none leading-relaxed"
            />
          </div>

          {/* Diagnostic Steps */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10px] font-semibold uppercase text-slate-400">
                Prüf- & Behebungsschritte
              </label>
              <button
                type="button"
                onClick={handleAddStep}
                className="text-xs text-red-400 hover:text-red-300 font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Schritt hinzufügen</span>
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {steps.map((st, idx) => (
                <div key={idx} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800/80 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-400 text-[11px]">Schritt {st.step}</span>
                    {steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveStep(idx)}
                        className="text-slate-500 hover:text-red-400 p-0.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={st.instruction}
                    onChange={(e) => handleStepChange(idx, e.target.value)}
                    placeholder="Anweisung (z.B. KLC Fühler reinigen)..."
                    className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-500"
                  />
                  <input
                    type="text"
                    value={st.expectedValue || ''}
                    onChange={(e) => handleStepChange(idx, st.instruction, e.target.value)}
                    placeholder="Sollwert (optional, z.B. > 50 µA)..."
                    className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1 text-[11px] text-amber-300 font-mono focus:outline-none focus:ring-1 focus:ring-red-500"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Reset Procedure */}
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
              Entstörung & Reset-Vorgehen
            </label>
            <input
              type="text"
              value={resetProcedure}
              onChange={(e) => setResetProcedure(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-500"
            />
          </div>

          {/* Spare Parts */}
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
              Ersatzteile (kommagetrennt)
            </label>
            <input
              type="text"
              value={sparePartsText}
              onChange={(e) => setSparePartsText(e.target.value)}
              placeholder="z.B. KLC 2002, Düse Danfoss 0.60, Magnetventilspule"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-500"
            />
          </div>

          {/* Modal Footer */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 shrink-0">
            {isModified && onResetToDefault && (
              <button
                type="button"
                onClick={() => {
                  onResetToDefault(entry.id);
                  onClose();
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Auf Werkseinstellung</span>
              </button>
            )}

            {onDelete && !isNewCode && (
              <button
                type="button"
                onClick={() => {
                  onDelete(entry);
                  onClose();
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-800/40 text-xs font-medium transition"
                title="Fehlercode löschen"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Löschen</span>
              </button>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
              >
                Abbrechen
              </button>

              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-md transition active:scale-95"
              >
                <Check className="w-4 h-4" />
                <span>{isNewCode ? 'Code in Datenbank speichern' : 'Änderungen speichern'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
