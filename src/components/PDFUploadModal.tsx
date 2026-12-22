import React, { useState } from 'react';
import { 
  extractTextFromPDF, 
  parseErrorCodesFromText, 
  fileToBase64, 
  requestAITableExtraction,
  normalizeErrorCode,
  getNormalizedSearchKey
} from '../utils/pdfParser.ts';
import { ErrorCodeEntry, CustomCategoryItem } from '../types/index.ts';
import { 
  Upload, 
  FileText, 
  Check, 
  Trash2, 
  AlertCircle, 
  Loader2, 
  Plus, 
  FileCheck,
  Sparkles,
  ClipboardPaste,
  Info,
  X,
  Edit2
} from 'lucide-react';

interface PDFUploadModalProps {
  onCodesImported: (newCodes: ErrorCodeEntry[]) => void;
  customCodes: ErrorCodeEntry[];
  onDeleteCustomCode: (id: string) => void;
  categories?: CustomCategoryItem[];
  onClose?: () => void;
}

export const PDFUploadModal: React.FC<PDFUploadModalProps> = ({
  onCodesImported,
  customCodes,
  onDeleteCustomCode,
  categories = [],
  onClose,
}) => {
  const [activeMode, setActiveMode] = useState<'upload' | 'paste' | 'manual' | 'manage'>('upload');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isAiProcessing, setIsAiProcessing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [extractedPreview, setExtractedPreview] = useState<ErrorCodeEntry[]>([]);
  const [pastedText, setPastedText] = useState<string>('');
  const [lastUploadedFile, setLastUploadedFile] = useState<File | null>(null);
  const [lastExtractedText, setLastExtractedText] = useState<string>('');

  // Target system category selection for bulk import
  const defaultCategory = categories[0]?.id || 'w-fm-25';
  const defaultSystemLabel = categories[0]?.label || 'W-FM 25';
  const [selectedTargetCat, setSelectedTargetCat] = useState<string>(defaultCategory);

  // Single manual code form
  const [manualCode, setManualCode] = useState<string>('');
  const [manualDiagCode, setManualDiagCode] = useState<string>('');
  const [manualTitle, setManualTitle] = useState<string>('');
  const [manualSystem, setManualSystem] = useState<string>(defaultSystemLabel);
  const [manualCategory, setManualCategory] = useState<string>(defaultCategory);
  const [manualCauses, setManualCauses] = useState<string>('');
  const [manualSteps, setManualSteps] = useState<string>('');

  // Update target category for all preview entries
  const handleTargetCategoryChange = (catId: string) => {
    setSelectedTargetCat(catId);
    const catObj = categories.find((c) => c.id === catId);
    const catLabel = catObj ? catObj.label : 'W-FM 25';

    setExtractedPreview((prev) =>
      prev.map((item) => ({
        ...item,
        systemCategory: catId,
        system: catLabel,
      }))
    );
  };

  // Handle PDF file upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMessage('Bitte wähle eine gültige PDF-Datei aus (z.B. Weishaupt W-FM 25 oder W-FM 50 Anleitung.pdf).');
      return;
    }

    setLastUploadedFile(file);
    setIsProcessing(true);
    setErrorMessage(null);
    setStatusMessage(`Lese Weishaupt PDF „${file.name}“ ein...`);
    setExtractedPreview([]);

    try {
      // 1. Try offline spatial table extraction first
      const { text, pageCount, extractedCodes } = await extractTextFromPDF(file);
      setLastExtractedText(text);
      setStatusMessage(`Analysiere Fehlertabelle über ${pageCount} Seiten (W-FM 50 4-spaltig oder W-FM 25 3-spaltig)...`);

      if (extractedCodes.length > 0) {
        // Apply current default category
        const catObj = categories.find((c) => c.id === selectedTargetCat);
        const mappedCodes = extractedCodes.map((item) => ({
          ...item,
          systemCategory: selectedTargetCat,
          system: catObj ? catObj.label : item.system,
        }));
        setExtractedPreview(mappedCodes);
        setStatusMessage(`${mappedCodes.length} Fehlercodes aus Tabelle lokal erkannt!`);
      } else {
        // Fallback to text parsing or AI option
        const textCodes = parseErrorCodesFromText(text, file.name);
        if (textCodes.length > 0) {
          const catObj = categories.find((c) => c.id === selectedTargetCat);
          setExtractedPreview(
            textCodes.map((item) => ({
              ...item,
              systemCategory: selectedTargetCat,
              system: catObj ? catObj.label : item.system,
            }))
          );
          setStatusMessage(`${textCodes.length} Fehlercodes aus Text erkannt!`);
        } else {
          setErrorMessage(
            `Im Dokument „${file.name}“ wurden keine bekannten Tabellenmuster automatisch erkannt. Klicke unten auf „Mit Gemini KI tiefenscannen“ oder kopiere die Tabelle in den Tab „Tabelle / Text einfügen“.`
          );
        }
      }
    } catch (err: unknown) {
      console.error('PDF parsing error:', err);
      setErrorMessage(
        'Die PDF-Struktur konnte nicht direkt im Browser entpackt werden. Nutze die KI-Tiefenanalyse oder kopiere die Tabelle in den Tab „Tabelle / Text einfügen“.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // AI-assisted table extraction for difficult or scanned PDFs
  const handleAIExtractPDF = async () => {
    if (!lastUploadedFile) {
      setErrorMessage('Bitte wähle zuerst eine PDF-Datei aus.');
      return;
    }

    setIsAiProcessing(true);
    setErrorMessage(null);
    setStatusMessage(`Sende Dokument „${lastUploadedFile.name}“ an Gemini zur Tabellenerkennung...`);

    try {
      const base64 = await fileToBase64(lastUploadedFile);
      const catObj = categories.find((c) => c.id === selectedTargetCat);
      const codes = await requestAITableExtraction({
        text: lastExtractedText,
        pdfBase64: base64,
        filename: lastUploadedFile.name,
        defaultSystem: catObj ? catObj.label : 'W-FM 50',
      });

      if (codes.length === 0) {
        setErrorMessage('Die KI konnte in diesem Dokument keine Fehlertabelle finden.');
      } else {
        const mapped = codes.map((c) => ({
          ...c,
          systemCategory: selectedTargetCat,
          system: catObj ? catObj.label : c.system,
        }));
        setExtractedPreview(mapped);
        setStatusMessage(`${mapped.length} Fehlercodes via KI präzise extrahiert!`);
      }
    } catch (err: any) {
      console.error('AI Table extraction failed:', err);
      setErrorMessage(`KI-Fehler: ${err.message || 'Konnte PDF nicht verarbeiten'}`);
    } finally {
      setIsAiProcessing(false);
    }
  };

  // Handle text paste parsing (offline)
  const handleParsePastedText = () => {
    if (!pastedText.trim()) return;
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const codes = parseErrorCodesFromText(pastedText, 'Eingefügte Tabelle');
      if (codes.length === 0) {
        setErrorMessage(
          'Keine Fehlercodes erkannt. Unterstützt werden Tabellen mit den Spalten: Fehlercode | Ursache | Behebung'
        );
      } else {
        const catObj = categories.find((c) => c.id === selectedTargetCat);
        const mapped = codes.map((c) => ({
          ...c,
          systemCategory: selectedTargetCat,
          system: catObj ? catObj.label : c.system,
        }));
        setExtractedPreview(mapped);
        setStatusMessage(`${mapped.length} Fehlercodes aus Tabelle erkannt!`);
      }
    } catch {
      setErrorMessage('Fehler bei der Tabellenanalyse.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle AI analysis of pasted text
  const handleAIExtractPastedText = async () => {
    if (!pastedText.trim()) return;
    setIsAiProcessing(true);
    setErrorMessage(null);
    setStatusMessage('Lasse Tabelle durch Gemini strukturieren (Fehlercode | Ursache | Behebung)...');

    try {
      const catObj = categories.find((c) => c.id === selectedTargetCat);
      const codes = await requestAITableExtraction({
        text: pastedText,
        filename: 'Eingefügter Tabellentext',
        defaultSystem: catObj ? catObj.label : 'W-FM 25',
      });

      if (codes.length === 0) {
        setErrorMessage('Keine Fehlercodes erkannt.');
      } else {
        const mapped = codes.map((c) => ({
          ...c,
          systemCategory: selectedTargetCat,
          system: catObj ? catObj.label : c.system,
        }));
        setExtractedPreview(mapped);
        setStatusMessage(`${mapped.length} Fehlercodes erfolgreich extrahiert!`);
      }
    } catch (err: any) {
      console.error('AI text extraction failed:', err);
      setErrorMessage(`KI-Fehler: ${err.message || 'Verarbeitung fehlgeschlagen'}`);
    } finally {
      setIsAiProcessing(false);
    }
  };

  // Insert example Weishaupt tables (W-FM 50 4-column or W-FM 25 3-column)
  const handleInsertSampleTable = (preset: 'wfm50' | 'wfm25' = 'wfm50') => {
    if (preset === 'wfm50') {
      const sample50 = `Fehlercode\tDiagnosecode\tUrsache\tBehebung
F21\t01\tKein Flammensignal bei Sicherheitszeit-Ende\tFlammenfühler KLC reinigen, Zündelektrodenabstand prüfen
F21\t02\tFlammenausfall während des Betriebs\tBrennstoffdruck und Magnetventil prüfen, Düse reinigen
F21\t03\tFlammenabriss durch zu hohen Luftüberschuss\tLuftklappenstellung und Verbrennungsluftdruck einmessen
F28\t01\tVerbrennungsluftdruckwächter schaltet nicht\tGebläsemotor und Differenzdruckschläuche auf Verstopfung prüfen
F28\t02\tLuftdruckwächter-Kontakt verschweißt\tDruckwächter austauschen
F10\t01\tKeine Freigabe von Klemme 3 (Ölvorwärmer)\tÖlvorwärmer und Thermostat prüfen`;
      setPastedText(sample50);
      const cat50 = categories.find((c) => c.id === 'w-fm-50-200');
      if (cat50) setSelectedTargetCat(cat50.id);
    } else {
      const sample25 = `Fehlercode\tUrsache\tBehebung
03h\tÖlvorwärmer schaltet nach 10 Minuten nicht zu\tÖlvorwärmer und Thermostat prüfen, Spannungsversorgung an Klemme 3 messen.
Abh\tBrenner blockiert / Störabschaltung\tBrennerstörung beheben und Entstörtaste ca. 1 Sekunde drücken.
02h\tKeine Flammenbildung bei Sicherheitszeit-Ende\tZündelektroden und Zündtrafo prüfen, Magnetventile auf Dichtheit testen.
15h\tFremdlicht vor Brennerstart\tFlammenfühler KLC prüfen, Fremdlichtquelle im Feuerraum beseitigen.
F21\tFlammenausfall im Betrieb\tFlammenfühler (KLC/Ionisation) prüfen, Öldruck bzw. Gasfließdruck messen.
F64\tKalibrierung: SCOT-Basiswert zu hoch\tSCOT-Elektrode prüfen oder erneuern, Abgasrückstau ausschließen.`;
      setPastedText(sample25);
    }
  };

  // Edit preview cell
  const handleUpdatePreviewRow = (idx: number, field: 'code' | 'diag' | 'cause' | 'action', value: string) => {
    setExtractedPreview((prev) => {
      const copy = [...prev];
      const target = { ...copy[idx] };
      if (field === 'code') {
        const norm = normalizeErrorCode(value);
        target.code = norm;
        target.subCode = getNormalizedSearchKey(norm);
      } else if (field === 'diag') {
        target.diagnoseCode = value;
      } else if (field === 'cause') {
        target.title = value;
        target.causes = [value];
      } else if (field === 'action') {
        target.diagnosticSteps = [{ step: 1, instruction: value }];
      }
      copy[idx] = target;
      return copy;
    });
  };

  // Delete preview row
  const handleDeletePreviewRow = (idx: number) => {
    setExtractedPreview((prev) => prev.filter((_, i) => i !== idx));
  };

  // Confirm import of previewed codes
  const handleConfirmImport = () => {
    if (extractedPreview.length === 0) return;
    onCodesImported(extractedPreview);
    const count = extractedPreview.length;
    setExtractedPreview([]);
    setStatusMessage(`${count} Fehlercodes erfolgreich in die App übernommen!`);
    setActiveMode('manage');
  };

  // Handle single code manual save
  const handleSaveManualCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;

    const norm = normalizeErrorCode(manualCode);
    const normKey = getNormalizedSearchKey(norm);

    const diagParts = manualDiagCode.split(/[,;\s]+/).map((d) => d.trim()).filter(Boolean);
    const diagnosticOptions = diagParts.length > 0
      ? diagParts.map((d) => ({
          code: d,
          cause: manualTitle.trim() || `Ursache zu Diagnose ${d}`,
          remedy: manualSteps.split('\n')[0] || 'Prüfschritte laut Dokumentation',
        }))
      : undefined;

    const newEntry: ErrorCodeEntry = {
      id: `manual_${normKey.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}`,
      code: norm,
      subCode: normKey,
      diagnoseCode: manualDiagCode.trim() || undefined,
      diagnosticOptions,
      system: manualSystem || 'Weishaupt',
      systemCategory: manualCategory || (manualDiagCode ? 'w-fm-50-200' : 'w-fm-25'),
      title: manualTitle.trim() || `Störung ${norm}`,
      severity: norm.startsWith('W') && !norm.endsWith('h') ? 'warnung' : 'kritisch',
      burnerTypes: ['Weishaupt Brenner'],
      fuel: 'Öl/Gas',
      description: `Manuell hinzugefügter Fehlercode für ${manualSystem}${manualDiagCode ? ` (Diagnose ${manualDiagCode})` : ''}.`,
      causes: manualCauses.split('\n').filter((c) => c.trim()),
      diagnosticSteps: manualSteps
        .split('\n')
        .filter((s) => s.trim())
        .map((step, idx) => ({
          step: idx + 1,
          instruction: step.trim(),
        })),
      resetProcedure: 'Entstörtaste am W-FM ca. 1 Sekunde drücken.',
      isCustom: true,
      sourceDocument: 'Manuelle Eingabe',
    };

    onCodesImported([newEntry]);
    setManualCode('');
    setManualDiagCode('');
    setManualTitle('');
    setManualCauses('');
    setManualSteps('');
    setStatusMessage(`Fehlercode ${norm} gespeichert!`);
    setActiveMode('manage');
  };

  return (
    <div className="space-y-4 text-slate-100">
      {/* Top Banner */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 shadow-sm">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-600/20 text-red-400 border border-red-500/30 flex items-center justify-center">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Weishaupt PDF & Tabellen-Import</h2>
              <p className="text-[11px] text-slate-400">
                Unterstützt <strong className="text-amber-400 font-semibold">W-FM 50</strong> (4 Spalten: Fehlercode, Diagnosecode, Ursache, Behebung), <strong className="text-amber-400">W-FM 25</strong> (03h, Abh), <strong className="text-slate-300">F-Codes</strong> und Blinkcodes
              </p>
            </div>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-md text-slate-400 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1.5 pt-3 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveMode('upload')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              activeMode === 'upload'
                ? 'bg-red-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            PDF hochladen
          </button>
          <button
            onClick={() => setActiveMode('paste')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              activeMode === 'paste'
                ? 'bg-red-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Tabelle / Text einfügen
          </button>
          <button
            onClick={() => setActiveMode('manual')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              activeMode === 'manual'
                ? 'bg-red-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Einzelnen Code anlegen
          </button>
          <button
            onClick={() => setActiveMode('manage')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              activeMode === 'manage'
                ? 'bg-red-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Eigene Codes ({customCodes.length})
          </button>
        </div>
      </div>

      {/* Global Target Category Picker (Which Brenner / Feuerungsmanager are these codes for?) */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-red-400 shrink-0" />
          <span className="text-xs text-slate-300 font-medium">
            Ziel-Brenner / Kategorie für Import zuweisen:
          </span>
        </div>
        <select
          value={selectedTargetCat}
          onChange={(e) => handleTargetCategoryChange(e.target.value)}
          className="bg-slate-950 border border-slate-700 text-xs text-white rounded-lg px-3 py-1.5 font-semibold focus:outline-none focus:ring-1 focus:ring-red-500"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {/* Messages */}
      {statusMessage && (
        <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-300 flex items-center gap-2">
          <FileCheck className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-300 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
          <div className="flex-1 space-y-1">
            <p>{errorMessage}</p>
            {lastUploadedFile && (
              <button
                onClick={handleAIExtractPDF}
                disabled={isAiProcessing}
                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-[11px] shadow transition"
              >
                {isAiProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Mit Gemini KI tiefenscannen</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* MODE 1: PDF UPLOAD */}
      {activeMode === 'upload' && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center mx-auto text-red-400">
            {isProcessing || isAiProcessing ? (
              <Loader2 className="w-8 h-8 animate-spin text-red-500" />
            ) : (
              <FileText className="w-8 h-8" />
            )}
          </div>

          <div>
            <h3 className="text-sm font-bold text-white">
              Weishaupt PDF-Betriebsanleitung hochladen
            </h3>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              Lade deine Weishaupt Betriebsanleitung (z.B. W-FM 25, W-FM 20, W-FM 50/100 oder WTC) als PDF hoch. 
              Erkennt alle W-FM 25 Störcodes (<span className="text-amber-400 font-semibold">03h, Abh, 02h</span> etc.) sowie klassische F-Codes in der 3-spaltigen Tabelle (<span className="text-slate-200">Fehlercode | Ursache | Behebung</span>).
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <label className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 text-white font-bold text-xs shadow-md cursor-pointer transition">
              <Upload className="w-4 h-4" />
              <span>PDF-Datei auswählen...</span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileUpload}
                disabled={isProcessing || isAiProcessing}
                className="hidden"
              />
            </label>

            {lastUploadedFile && (
              <button
                type="button"
                onClick={handleAIExtractPDF}
                disabled={isAiProcessing || isProcessing}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 font-bold text-xs shadow-md transition"
              >
                {isAiProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-400" />}
                <span>KI-Tiefenscan für „{lastUploadedFile.name}“</span>
              </button>
            )}
          </div>

          <div className="pt-2 text-[11px] text-slate-500">
            Tipp: Läuft 100% offline im Browser. Bei gescannten Dokumenten oder Handbüchern mit Sonderlayouts steht der KI-Tiefenscan bereit.
          </div>
        </div>
      )}

      {/* MODE 2: TEXT & TABLE PASTE */}
      {activeMode === 'paste' && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Tabelle aus Weishaupt-Handbuch einfügen
              </h3>
              <p className="text-[11px] text-slate-400">
                Unterstützt W-FM 25 Codes (<strong className="text-amber-400">03h, Abh, 02h, 15h</strong>), F-Codes & Blinkcodes in 3 Spalten: <span className="text-slate-300 font-semibold">Fehlercode | Ursache | Behebung</span>
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleInsertSampleTable('wfm50')}
                className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1 bg-amber-950/40 border border-amber-800/40 px-2 py-1 rounded-lg"
                title="W-FM 50 4-spaltiges Muster laden"
              >
                <ClipboardPaste className="w-3 h-3" />
                <span>W-FM 50 Beispiel</span>
              </button>
              <button
                type="button"
                onClick={() => handleInsertSampleTable('wfm25')}
                className="text-[11px] font-semibold text-red-400 hover:text-red-300 flex items-center gap-1 bg-red-950/40 border border-red-800/40 px-2 py-1 rounded-lg"
                title="W-FM 25 3-spaltiges Muster laden"
              >
                <ClipboardPaste className="w-3 h-3" />
                <span>W-FM 25 Beispiel</span>
              </button>
            </div>
          </div>

          <textarea
            rows={7}
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder={`Kopiere hier z.B. direkt aus dem PDF-Betrachter (auch W-FM 25 Hex-Codes wie 03h, Abh, 02h):\n\nFehlercode\tUrsache\tBehebung\n03h\tÖlvorwärmer schaltet nach 10 Minuten nicht zu\tÖlvorwärmer bzw. Thermostat prüfen\nAbh\tBrenner blockiert / Störung\tEntstörtaste am W-FM 25 ca. 1 Sekunde drücken\n02h\tKeine Flamme bei Sicherheitszeit-Ende\tZündung & Magnetventile prüfen\nF21\tFlammenausfall im Betrieb\tFlammenfühler prüfen\nF64\tKalibrierung: SCOT-Basiswert zu hoch\tSCOT-Elektrode prüfen\n\n(Spalten mit Tabulator, Trennstrich | oder mehreren Leerzeichen)`}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-red-500 font-mono leading-relaxed"
          />

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              onClick={handleParsePastedText}
              disabled={!pastedText.trim() || isProcessing}
              className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold text-xs transition flex items-center justify-center gap-2 shadow"
            >
              {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>Tabelle lokal auslesen (Offline)</span>
            </button>

            <button
              onClick={handleAIExtractPastedText}
              disabled={!pastedText.trim() || isAiProcessing}
              className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-amber-300 border border-amber-500/30 font-semibold text-xs transition flex items-center justify-center gap-2"
              title="Intelligente KI-Strukturierung falls die Tabelle unregelmäßig formatiert ist"
            >
              {isAiProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-400" />}
              <span>Mit KI strukturieren</span>
            </button>
          </div>
        </div>
      )}

      {/* PREVIEW OF EXTRACTED 4/3-COLUMN TABLE */}
      {extractedPreview.length > 0 && (
        <div className="rounded-2xl bg-slate-900 border border-red-900/50 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Erkannte Fehlertabelle ({extractedPreview.length} Einträge)
                </h3>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Spalten: <strong className="text-amber-400">Fehlercode</strong> | <strong className="text-amber-300">Diagnosecode (W-FM 50)</strong> | <strong className="text-slate-300">Ursache | Behebung</strong>. Werte können hier direkt korrigiert werden.
              </p>
            </div>

            <button
              onClick={handleConfirmImport}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition active:scale-95 flex items-center justify-center gap-1.5 self-start sm:self-auto"
            >
              <Check className="w-4 h-4" />
              <span>Alle {extractedPreview.length} Codes speichern</span>
            </button>
          </div>

          {/* 4/3-Column Table View */}
          <div className="overflow-x-auto max-h-80 border border-slate-800 rounded-xl bg-slate-950">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-900 text-slate-400 sticky top-0 border-b border-slate-800 z-10">
                <tr>
                  <th className="py-2 px-3 font-semibold w-24">Fehlercode</th>
                  <th className="py-2 px-3 font-semibold w-28 text-amber-300">Diagnosecode</th>
                  <th className="py-2 px-3 font-semibold">Ursache</th>
                  <th className="py-2 px-3 font-semibold">Behebung</th>
                  <th className="py-2 px-2 w-10 text-center">Aktion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-sans">
                {extractedPreview.map((item, idx) => (
                  <tr key={item.id || idx} className="hover:bg-slate-900/50 transition">
                    <td className="py-2 px-2 align-top">
                      <textarea
                        rows={2}
                        value={item.code}
                        onChange={(e) => handleUpdatePreviewRow(idx, 'code', e.target.value)}
                        className="w-full font-mono font-bold text-amber-400 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs focus:ring-1 focus:ring-red-500 focus:outline-none resize-none leading-tight"
                      />
                    </td>
                    <td className="py-2 px-2 align-top">
                      <textarea
                        rows={2}
                        value={item.diagnoseCode || ''}
                        onChange={(e) => handleUpdatePreviewRow(idx, 'diag', e.target.value)}
                        placeholder="z.B. 01, 02"
                        className="w-full font-mono font-semibold text-amber-300 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs focus:ring-1 focus:ring-red-500 focus:outline-none resize-none leading-tight"
                      />
                    </td>
                    <td className="py-2 px-2 align-top">
                      <textarea
                        rows={2}
                        value={item.title || (item.causes && item.causes[0]) || ''}
                        onChange={(e) => handleUpdatePreviewRow(idx, 'cause', e.target.value)}
                        className="w-full text-slate-200 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs focus:ring-1 focus:ring-red-500 focus:outline-none resize-none leading-relaxed"
                      />
                    </td>
                    <td className="py-2 px-2 align-top">
                      <textarea
                        rows={2}
                        value={
                          item.diagnosticSteps && item.diagnosticSteps[0]
                            ? item.diagnosticSteps.map((s) => s.instruction).join('\n')
                            : ''
                        }
                        onChange={(e) => handleUpdatePreviewRow(idx, 'action', e.target.value)}
                        className="w-full text-slate-300 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs focus:ring-1 focus:ring-red-500 focus:outline-none resize-none leading-relaxed"
                      />
                    </td>
                    <td className="py-2 px-2 align-middle text-center">
                      <button
                        onClick={() => handleDeletePreviewRow(idx)}
                        className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-slate-800 transition"
                        title="Zeile entfernen"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODE 3: MANUAL ENTRY */}
      {activeMode === 'manual' && (
        <form onSubmit={handleSaveManualCode} className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 pb-1 border-b border-slate-800">
            Neuen Fehlercode manuell anlegen
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                Fehlercode (2-zeilig möglich)
              </label>
              <textarea
                rows={2}
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="z.B. F21&#10;oder 03h"
                required
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500 font-mono font-bold resize-none leading-tight"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase text-amber-400 mb-1">
                Diagnosecode (W-FM 50)
              </label>
              <textarea
                rows={2}
                value={manualDiagCode}
                onChange={(e) => setManualDiagCode(e.target.value)}
                placeholder="z.B. 01, 02&#10;(optional)"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-amber-300 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-red-500 font-mono font-semibold resize-none leading-tight"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                Kategorie / System
              </label>
              <select
                value={manualCategory}
                onChange={(e) => {
                  const catId = e.target.value;
                  setManualCategory(catId);
                  const found = categories.find((c) => c.id === catId);
                  if (found) setManualSystem(found.label);
                }}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-500 font-medium"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
              Spalte Ursache (Titel / Hauptursache)
            </label>
            <input
              type="text"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="z.B. Kein Flammensignal bei Sicherheitszeit-Ende"
              required
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
              Mögliche Ursachen im Detail (eine pro Zeile)
            </label>
            <textarea
              rows={2}
              value={manualCauses}
              onChange={(e) => setManualCauses(e.target.value)}
              placeholder="z.B. Flammenfühler KLC verschmutzt&#10;Zündelektrodenabstand fehlerhaft"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500 resize-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
              Spalte Behebung / Abhilfeschritte (eine pro Zeile)
            </label>
            <textarea
              rows={2}
              value={manualSteps}
              onChange={(e) => setManualSteps(e.target.value)}
              placeholder="z.B. Flammenfühler reinigen oder tauschen&#10;Zündelektroden auf 3-4 mm Abstand justieren"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500 resize-none"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-xs shadow transition active:scale-98"
          >
            Code in Datenbank speichern
          </button>
        </form>
      )}

      {/* MODE 4: MANAGE CUSTOM CODES */}
      {activeMode === 'manage' && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Gespeicherte Fehlercodes ({customCodes.length})
            </h3>
            <button
              onClick={() => setActiveMode('upload')}
              className="text-xs text-red-400 hover:text-red-300 font-semibold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Weiteres Dokument importieren</span>
            </button>
          </div>

          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {customCodes.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800/40 text-xs">
                      {item.code}
                    </span>
                    <span className="font-bold text-white text-xs">{item.title}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Kategorie: <span className="text-slate-300 font-medium">{item.system}</span>
                    {item.sourceDocument && (
                      <> · Quelle: <span className="text-slate-400">{item.sourceDocument}</span></>
                    )}
                  </div>
                  {item.diagnosticSteps && item.diagnosticSteps.length > 0 && (
                    <div className="text-[11px] text-slate-400 pt-0.5">
                      <strong className="text-slate-300">Behebung:</strong> {item.diagnosticSteps[0].instruction}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => onDeleteCustomCode(item.id)}
                  className="p-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-400 hover:text-red-400 transition shrink-0"
                  title="Diesen Code löschen"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}

            {customCodes.length === 0 && (
              <div className="text-center py-8 text-xs text-slate-500">
                Noch keine benutzerdefinierten Codes gespeichert. Lade ein Weishaupt PDF hoch oder kopiere eine Tabelle ein.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
