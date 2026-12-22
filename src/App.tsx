import React, { useState, useMemo, useEffect } from 'react';
import { WEISHAUPT_ERROR_CODES } from './data/weishauptData.ts';
import { BurnerCategory, ErrorCodeEntry, CustomCategoryItem, SavedPlantNote } from './types/index.ts';
import { Header } from './components/Header.tsx';
import { ErrorCodeCard } from './components/ErrorCodeCard.tsx';
import { QuickKeypad } from './components/QuickKeypad.tsx';
import { BlinkcodeDecoder } from './components/BlinkcodeDecoder.tsx';
import { AIDiagnoseModal } from './components/AIDiagnoseModal.tsx';
import { SavedNotesModal } from './components/SavedNotesModal.tsx';
import { PDFUploadModal } from './components/PDFUploadModal.tsx';
import { EditErrorCodeModal } from './components/EditErrorCodeModal.tsx';
import { ManageCategoriesModal } from './components/ManageCategoriesModal.tsx';
import { ExportAndInstallModal } from './components/ExportAndInstallModal.tsx';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal.tsx';
import { 
  Search, 
  KeyRound, 
  X, 
  AlertCircle, 
  UploadCloud, 
  Sliders, 
  Plus, 
  BookOpen, 
  Smartphone,
  PlusCircle
} from 'lucide-react';
import { 
  normalizeErrorCode, 
  getNormalizedSearchKey, 
  matchesNormalizedCode 
} from './utils/codeNormalization.ts';
import { registerSW } from 'virtual:pwa-register';

const CUSTOM_CODES_KEY = 'weishaupt_custom_codes_v1';
const CODE_OVERRIDES_KEY = 'weishaupt_code_overrides_v1';
const CATEGORIES_KEY = 'weishaupt_custom_categories_v2';
const DELETED_CODES_KEY = 'weishaupt_deleted_code_ids_v1';

const DEFAULT_CATEGORIES: CustomCategoryItem[] = [
  { id: 'w-fm-25', label: 'W-FM 25' },
  { id: 'w-fm-20', label: 'W-FM 20' },
  { id: 'w-fm-05-10', label: 'W-FM 05/10' },
  { id: 'w-fm-50-200', label: 'W-FM 50/100/200' },
  { id: 'wtc', label: 'WTC Brennwert' },
  { id: 'blinkcode', label: 'Blinkcodes' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<'codes' | 'blink' | 'pdf' | 'notes' | 'ai'>('codes');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<BurnerCategory>('alle');
  const [selectedFuel, setSelectedFuel] = useState<'alle' | 'Öl' | 'Gas' | 'Brennwert'>('alle');
  const [showKeypad, setShowKeypad] = useState<boolean>(false);
  const [selectedEntryForAI, setSelectedEntryForAI] = useState<ErrorCodeEntry | null>(null);
  const [selectedEntryForNotes, setSelectedEntryForNotes] = useState<ErrorCodeEntry | null>(null);
  const [editingEntry, setEditingEntry] = useState<ErrorCodeEntry | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<ErrorCodeEntry | null>(null);
  const [showManageCategories, setShowManageCategories] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [notesCount, setNotesCount] = useState<number>(0);

  // Dynamic user-customizable category buttons
  const [categories, setCategories] = useState<CustomCategoryItem[]>(() => {
    try {
      const stored = localStorage.getItem(CATEGORIES_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_CATEGORIES;
  });

  // Custom imported error codes (from PDF or manual input)
  const [customCodes, setCustomCodes] = useState<ErrorCodeEntry[]>(() => {
    try {
      const stored = localStorage.getItem(CUSTOM_CODES_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Technician overrides for pre-existing or custom codes
  const [codeOverrides, setCodeOverrides] = useState<Record<string, ErrorCodeEntry>>(() => {
    try {
      const stored = localStorage.getItem(CODE_OVERRIDES_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Track deleted error code IDs
  const [deletedCodeIds, setDeletedCodeIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(DELETED_CODES_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Save categories to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
    } catch (e) {
      console.error('Failed to save categories to storage', e);
    }
  }, [categories]);

  // Save custom codes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_CODES_KEY, JSON.stringify(customCodes));
    } catch (e) {
      console.error('Failed to save custom codes to storage', e);
    }
  }, [customCodes]);

  // Save code overrides to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CODE_OVERRIDES_KEY, JSON.stringify(codeOverrides));
    } catch (e) {
      console.error('Failed to save code overrides to storage', e);
    }
  }, [codeOverrides]);

  // Save deleted code IDs to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(DELETED_CODES_KEY, JSON.stringify(deletedCodeIds));
    } catch (e) {
      console.error('Failed to save deleted code IDs', e);
    }
  }, [deletedCodeIds]);

  // Combined dataset of built-in + custom user codes + technician edits (excluding deleted)
  const allCodes = useMemo(() => {
    const deletedSet = new Set(deletedCodeIds);
    const base = WEISHAUPT_ERROR_CODES
      .filter((item) => !deletedSet.has(item.id))
      .map((item) => codeOverrides[item.id] || item);
    const userCodes = customCodes
      .filter((item) => !deletedSet.has(item.id))
      .map((item) => codeOverrides[item.id] || item);
    return [...userCodes, ...base];
  }, [customCodes, codeOverrides, deletedCodeIds]);

  // Register service worker for offline readiness
  useEffect(() => {
    try {
      registerSW({ immediate: true });
    } catch (e) {
      console.warn('PWA service worker registration:', e);
    }

    // Read notes count from localStorage
    try {
      const stored = localStorage.getItem('weishaupt_plant_notes_v1');
      if (stored) {
        const parsed = JSON.parse(stored);
        setNotesCount(Array.isArray(parsed) ? parsed.length : 0);
      }
    } catch {
      // ignore
    }
  }, []);

  // Filtered error codes
  const filteredCodes = useMemo(() => {
    return allCodes.filter((item) => {
      // Category filter matching
      if (selectedCategory !== 'alle') {
        const matchesCategory =
          item.systemCategory === selectedCategory ||
          categories.some(
            (c) =>
              c.id === selectedCategory &&
              item.system.toLowerCase().includes(c.label.toLowerCase())
          );
        if (!matchesCategory) return false;
      }

      // Fuel filter
      if (selectedFuel !== 'alle') {
        if (selectedFuel === 'Öl' && !item.fuel.includes('Öl')) return false;
        if (selectedFuel === 'Gas' && !item.fuel.includes('Gas')) return false;
        if (selectedFuel === 'Brennwert' && item.fuel !== 'Brennwert') return false;
      }

      // Search query with normalization matching (treats 03h and F03h, 28 and F28 as identical, matches diagnose codes)
      if (searchQuery.trim()) {
        const matchesCode = matchesNormalizedCode(searchQuery, item.code, item.subCode, item.diagnoseCode, item.diagnosticOptions);

        const q = searchQuery.toLowerCase().trim();
        const cleanQ = q.replace(/[^a-z0-9]/g, '');

        const systemMatch = 
          item.system.toLowerCase().includes(q) || 
          item.systemCategory.toLowerCase().includes(q) ||
          cleanQ.includes(item.system.toLowerCase().replace(/[^a-z0-9]/g, ''));

        const titleMatch = item.title.toLowerCase().includes(q);
        const descMatch = item.description.toLowerCase().includes(q);
        const causeMatch = item.causes.some((c) => c.toLowerCase().includes(q));
        const burnerMatch = item.burnerTypes.some((b) => b.toLowerCase().includes(q));

        return matchesCode || systemMatch || titleMatch || descMatch || causeMatch || burnerMatch;
      }

      return true;
    });
  }, [allCodes, selectedCategory, selectedFuel, searchQuery, categories]);

  const handleOpenNotes = (entry: ErrorCodeEntry) => {
    setSelectedEntryForNotes(entry);
    setActiveTab('notes');
  };

  const handleAskAI = (entry: ErrorCodeEntry) => {
    setSelectedEntryForAI(entry);
    setActiveTab('ai');
  };

  const handleSelectCodeFromNotes = (code: string) => {
    setSearchQuery(code);
    setActiveTab('codes');
  };

  const handleCodesImported = (newCodes: ErrorCodeEntry[]) => {
    setCustomCodes((prev) => {
      const merged = [...prev];
      for (const item of newCodes) {
        const normCode = normalizeErrorCode(item.code);
        const normKey = getNormalizedSearchKey(normCode);
        const cleanItem: ErrorCodeEntry = {
          ...item,
          code: normCode,
          subCode: normKey,
        };

        const existingIdx = merged.findIndex(
          (m) => getNormalizedSearchKey(m.code) === normKey && m.systemCategory === item.systemCategory
        );

        if (existingIdx >= 0) {
          const prevEntry = merged[existingIdx];
          const mergedDiagOptions = [...(prevEntry.diagnosticOptions || [])];
          if (cleanItem.diagnosticOptions) {
            for (const opt of cleanItem.diagnosticOptions) {
              if (!mergedDiagOptions.some((o) => o.code === opt.code)) {
                mergedDiagOptions.push(opt);
              }
            }
          }

          const allDiagCodes = Array.from(new Set([
            ...(prevEntry.diagnoseCode ? prevEntry.diagnoseCode.split(/[,;\s]+/) : []),
            ...(cleanItem.diagnoseCode ? cleanItem.diagnoseCode.split(/[,;\s]+/) : []),
            ...mergedDiagOptions.map((o) => o.code)
          ].filter(Boolean))).join(', ');

          merged[existingIdx] = {
            ...prevEntry,
            ...cleanItem,
            id: prevEntry.id,
            diagnoseCode: allDiagCodes || undefined,
            diagnosticOptions: mergedDiagOptions.length > 0 ? mergedDiagOptions : undefined,
          };
        } else {
          merged.unshift(cleanItem);
        }
      }
      return merged;
    });
  };

  const handleDeleteCustomCode = (id: string) => {
    const found = allCodes.find((c) => c.id === id);
    if (found) {
      setEntryToDelete(found);
    } else {
      setCustomCodes((prev) => prev.filter((c) => c.id !== id));
    }
  };

  const handleRequestDelete = (entry: ErrorCodeEntry) => {
    setEntryToDelete(entry);
  };

  const handleConfirmDelete = () => {
    if (!entryToDelete) return;
    const id = entryToDelete.id;
    setCustomCodes((prev) => prev.filter((c) => c.id !== id));
    setCodeOverrides((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    setDeletedCodeIds((prev) => Array.from(new Set([...prev, id])));
    setEntryToDelete(null);
  };

  const handleSaveOverride = (updatedEntry: ErrorCodeEntry) => {
    const norm = normalizeErrorCode(updatedEntry.code);
    const normKey = getNormalizedSearchKey(norm);
    const cleanedEntry: ErrorCodeEntry = {
      ...updatedEntry,
      code: norm,
      subCode: normKey,
    };

    const exists = customCodes.some((c) => c.id === cleanedEntry.id);
    if (!exists) {
      setCustomCodes((prev) => [cleanedEntry, ...prev]);
    } else {
      setCustomCodes((prev) => prev.map((c) => (c.id === cleanedEntry.id ? cleanedEntry : c)));
    }

    setCodeOverrides((prev) => ({
      ...prev,
      [cleanedEntry.id]: cleanedEntry,
    }));
  };

  const handleResetOverride = (id: string) => {
    setCodeOverrides((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  // Create a brand new error code template
  const handleCreateNewCode = (prefilledCatId?: string, prefilledBlinkCount?: number) => {
    const targetCategory = categories.find((c) => c.id === prefilledCatId) || categories[0];
    const isBlink = prefilledCatId === 'blinkcode' || Boolean(prefilledBlinkCount);

    const template: ErrorCodeEntry = {
      id: `manual_${Date.now()}`,
      code: isBlink ? `Blinkcode ${prefilledBlinkCount || 2}x` : '',
      subCode: isBlink ? `${prefilledBlinkCount || 2}` : '',
      system: isBlink ? 'Blinkcode' : (targetCategory?.label || 'W-FM 25'),
      systemCategory: isBlink ? 'blinkcode' : (targetCategory?.id || 'w-fm-25'),
      title: isBlink ? `${prefilledBlinkCount || 2}x Blinken: Störung` : '',
      severity: 'kritisch',
      burnerTypes: ['Weishaupt Brenner'],
      fuel: 'Öl/Gas',
      description: '',
      causes: [],
      diagnosticSteps: [{ step: 1, instruction: '' }],
      resetProcedure: 'Entstörtaste 1 Sekunde drücken.',
      blinkCount: prefilledBlinkCount,
      isCustom: true,
    };

    setEditingEntry(template);
  };

  // Restore full backup JSON
  const handleImportBackup = (data: {
    customCodes?: ErrorCodeEntry[];
    codeOverrides?: Record<string, ErrorCodeEntry>;
    categories?: CustomCategoryItem[];
    blinkCounts?: number[];
    deletedCodeIds?: string[];
    plantNotes?: SavedPlantNote[];
  }) => {
    if (data.customCodes && Array.isArray(data.customCodes)) {
      setCustomCodes(data.customCodes);
    }
    if (data.codeOverrides) {
      setCodeOverrides(data.codeOverrides);
    }
    if (data.categories && Array.isArray(data.categories)) {
      setCategories(data.categories);
    }
    if (data.deletedCodeIds && Array.isArray(data.deletedCodeIds)) {
      setDeletedCodeIds(data.deletedCodeIds);
    }
    if (data.blinkCounts && Array.isArray(data.blinkCounts)) {
      localStorage.setItem('weishaupt_custom_blink_counts_v1', JSON.stringify(data.blinkCounts));
    }
    if (data.plantNotes && Array.isArray(data.plantNotes)) {
      localStorage.setItem('weishaupt_plant_notes_v1', JSON.stringify(data.plantNotes));
      setNotesCount(data.plantNotes.length);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans pb-[max(4.5rem,calc(3.5rem+env(safe-area-inset-bottom)))] selection:bg-red-500 selection:text-white">
      {/* App Header & Navigation */}
      <Header
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'ai' && !selectedEntryForAI) {
            setSelectedEntryForAI(null);
          }
        }}
        savedNotesCount={notesCount}
        onOpenInstallGuide={() => setShowExportModal(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-4 py-4">
        {/* TAB 1: FEHLERCODES */}
        {activeTab === 'codes' && (
          <div className="space-y-3.5">
            {/* Search Input Bar with Tactile Dialpad Toggle */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Code oder Suchbegriff (z.B. 03h, Abh, 02h, F28, Flamme)..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-9 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500 shadow-sm"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Quick Keypad Toggle Button */}
              <button
                onClick={() => setShowKeypad(!showKeypad)}
                className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition active:scale-95 ${
                  showKeypad
                    ? 'bg-red-600 border-red-500 text-white shadow-sm'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
                title="Tastatur für Einhandbedienung öffnen"
              >
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:inline">Ziffernblock</span>
              </button>
            </div>

            {/* Quick Keypad Overlay */}
            {showKeypad && (
              <div className="animate-in fade-in slide-in-from-top-2 duration-150">
                <QuickKeypad
                  value={searchQuery}
                  onChange={(val) => setSearchQuery(val)}
                  onClear={() => setSearchQuery('')}
                  onClose={() => setShowKeypad(false)}
                />
              </div>
            )}

            {/* Primary Action Row - Always prominently visible */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/60 border border-slate-800/80 rounded-xl p-2 shadow-sm">
              <div className="flex items-center gap-2 flex-wrap">
                {/* Main "Fehlercode per Hand einfügen" button */}
                <button
                  type="button"
                  onClick={() => handleCreateNewCode(selectedCategory !== 'alle' ? selectedCategory : undefined)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs shadow-sm transition"
                  title="Fehlercode manuell per Hand eintragen"
                >
                  <PlusCircle className="w-4 h-4 text-white" />
                  <span>Fehlercode per Hand einfügen</span>
                </button>

                {/* PDF / Tabelle importieren */}
                <button
                  type="button"
                  onClick={() => setActiveTab('pdf')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 border border-slate-700/80 font-semibold text-xs transition"
                  title="Weishaupt PDF-Handbuch oder Tabelle importieren"
                >
                  <UploadCloud className="w-4 h-4 text-red-400" />
                  <span>PDF / Tabelle importieren</span>
                </button>
              </div>

              {/* Category Buttons Management */}
              <button
                type="button"
                onClick={() => setShowManageCategories(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-amber-300 border border-amber-900/40 text-xs font-medium transition"
                title="Kategorien & Filter-Buttons anpassen, umbenennen oder neu anlegen"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Buttons anpassen</span>
                <span className="sm:hidden">Anpassen</span>
              </button>
            </div>

            {/* Horizontally Scrollable Category Filter Bar */}
            <div className="relative">
              <div className="flex items-center gap-1.5 overflow-x-auto py-1 scroll-smooth scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
                {/* "Alle" default button */}
                <button
                  type="button"
                  onClick={() => setSelectedCategory('alle')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                    selectedCategory === 'alle'
                      ? 'bg-slate-200 text-slate-950 font-bold shadow-sm'
                      : 'bg-slate-900 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  Alle Systeme
                </button>

                {/* Dynamic User Categories */}
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(selectedCategory === cat.id ? 'alle' : cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                      selectedCategory === cat.id
                        ? 'bg-slate-200 text-slate-950 font-bold shadow-sm'
                        : 'bg-slate-900 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}

                {/* Quick add category button at end of bar */}
                <button
                  type="button"
                  onClick={() => setShowManageCategories(true)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800 border border-dashed border-slate-700 text-xs transition shrink-0"
                  title="Weitere Kategorie / Button hinzufügen"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Fuel Filter Pills & Count */}
            <div className="flex items-center justify-between text-xs text-slate-400 pt-0.5">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-medium mr-1 text-slate-500">Brennstoff:</span>
                {(['alle', 'Öl', 'Gas', 'Brennwert'] as const).map((fuel) => (
                  <button
                    key={fuel}
                    onClick={() => setSelectedFuel(fuel)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                      selectedFuel === fuel
                        ? 'bg-red-950/80 text-red-300 border border-red-800/60'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {fuel === 'alle' ? 'Alle' : fuel}
                  </button>
                ))}
              </div>

              <div className="text-[11px] text-slate-400 font-mono">
                {filteredCodes.length} {filteredCodes.length === 1 ? 'Eintrag' : 'Einträge'}
              </div>
            </div>

            {/* List of Error Codes */}
            <div className="space-y-3 pt-1">
              {filteredCodes.map((entry) => (
                <ErrorCodeCard
                  key={entry.id}
                  entry={entry}
                  onOpenNotes={handleOpenNotes}
                  onAskAI={handleAskAI}
                  onEdit={(item) => setEditingEntry(item)}
                  onDelete={handleRequestDelete}
                  isOverridden={Boolean(codeOverrides[entry.id])}
                  defaultExpanded={filteredCodes.length === 1}
                />
              ))}

              {/* Empty state: Database is completely empty */}
              {filteredCodes.length === 0 && allCodes.length === 0 && (
                <div className="text-center py-12 rounded-2xl bg-slate-900/80 border border-slate-800 p-6 space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-red-600/20 text-red-400 border border-red-500/30 flex items-center justify-center mx-auto">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-white">Deine Fehlercode-Datenbank ist bereit</h3>
                    <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                      Die Standard-Störcodes wurden wie gewünscht entfernt. Du kannst nun deine eigenen Codes aus den Weishaupt Anleitungen einpflegen.
                    </p>
                  </div>

                  <div className="pt-2 flex flex-wrap justify-center gap-2.5 max-w-md mx-auto">
                    <button
                      onClick={() => handleCreateNewCode()}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center gap-2 shadow-md transition active:scale-95"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Fehlercode per Hand einfügen</span>
                    </button>

                    <button
                      onClick={() => setActiveTab('pdf')}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-2 transition active:scale-95"
                    >
                      <UploadCloud className="w-4 h-4 text-red-400" />
                      <span>PDF-Anleitung hochladen</span>
                    </button>

                    <button
                      onClick={() => setShowExportModal(true)}
                      className="w-full px-4 py-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-xs text-sky-400 flex items-center justify-center gap-2 transition"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>Windows 11 & Android Installation / Backup</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Empty state: Filter returned 0 results */}
              {filteredCodes.length === 0 && allCodes.length > 0 && (
                <div className="text-center py-12 rounded-2xl bg-slate-900/60 border border-slate-800 p-6 space-y-2">
                  <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
                  <p className="text-sm font-semibold text-white">Kein passender Fehlercode gefunden</p>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Möchtest du diesen Code neu anlegen oder den Filter zurücksetzen?
                  </p>
                  <div className="pt-2 flex flex-wrap justify-center gap-2">
                    <button
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('alle');
                        setSelectedFuel('alle');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                    >
                      Filter zurücksetzen
                    </button>
                    <button
                      onClick={() => handleCreateNewCode(selectedCategory !== 'alle' ? selectedCategory : undefined)}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs text-white flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Code „{searchQuery}“ anlegen</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: BLINKCODES */}
        {activeTab === 'blink' && (
          <BlinkcodeDecoder
            allCodes={allCodes}
            onOpenNotes={handleOpenNotes}
            onAskAI={handleAskAI}
            onEdit={(item) => setEditingEntry(item)}
            onDelete={handleRequestDelete}
            onCreateBlinkEntry={(blinkCount) => handleCreateNewCode('blinkcode', blinkCount)}
          />
        )}

        {/* TAB 3: PDF-UPLOAD & MANUELLER IMPORT */}
        {activeTab === 'pdf' && (
          <PDFUploadModal
            onCodesImported={handleCodesImported}
            customCodes={customCodes}
            onDeleteCustomCode={handleDeleteCustomCode}
            categories={categories}
            onClose={() => setActiveTab('codes')}
          />
        )}

        {/* TAB 4: NOTIZEN */}
        {activeTab === 'notes' && (
          <SavedNotesModal
            initialErrorCode={selectedEntryForNotes?.code}
            onSelectCode={handleSelectCodeFromNotes}
            onNotesCountChange={setNotesCount}
          />
        )}

        {/* TAB 5: KI-MEISTER */}
        {activeTab === 'ai' && (
          <AIDiagnoseModal
            initialEntry={selectedEntryForAI}
            onClose={() => setActiveTab('codes')}
          />
        )}

        {/* Modal: Manuelle Bearbeitung / Neuanlage eines Fehlercodes */}
        {editingEntry && (
          <EditErrorCodeModal
            entry={editingEntry}
            onSave={handleSaveOverride}
            onResetToDefault={handleResetOverride}
            onDelete={handleRequestDelete}
            isModified={Boolean(codeOverrides[editingEntry.id])}
            availableCategories={categories}
            onClose={() => setEditingEntry(null)}
          />
        )}

        {/* Modal: Sicherheitsabfrage vor dem Löschen */}
        {entryToDelete && (
          <ConfirmDeleteModal
            entry={entryToDelete}
            onConfirm={handleConfirmDelete}
            onCancel={() => setEntryToDelete(null)}
          />
        )}

        {/* Modal: Kategorien & Buttons verwalten */}
        {showManageCategories && (
          <ManageCategoriesModal
            categories={categories}
            onSaveCategories={(newCats) => setCategories(newCats)}
            onClose={() => setShowManageCategories(false)}
          />
        )}

        {/* Modal: Android Installation & Backup Hub */}
        {showExportModal && (
          <ExportAndInstallModal
            customCodes={customCodes}
            codeOverrides={codeOverrides}
            categories={categories}
            deletedCodeIds={deletedCodeIds}
            onImportBackup={handleImportBackup}
            onClose={() => setShowExportModal(false)}
          />
        )}
      </main>

      {/* Mobile Floating Action Button for quick one-thumb error code creation */}
      {activeTab === 'codes' && !editingEntry && !entryToDelete && !showExportModal && !showManageCategories && (
        <button
          type="button"
          onClick={() => handleCreateNewCode(selectedCategory !== 'alle' ? selectedCategory : undefined)}
          className="sm:hidden fixed right-4 bottom-[calc(3.25rem+env(safe-area-inset-bottom))] z-30 w-12 h-12 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white shadow-xl shadow-black/50 border border-emerald-400/40 flex items-center justify-center transition"
          aria-label="Fehlercode hinzufügen"
          title="Fehlercode per Hand einfügen"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Quick Bottom Bar for Phone Thumbs */}
      <footer className="fixed bottom-0 inset-x-0 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] px-4 text-center text-[10px] text-slate-400 flex items-center justify-between max-w-4xl mx-auto">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
          <span>{allCodes.length} Codes gespeichert</span>
        </div>
        <button
          onClick={() => setShowExportModal(true)}
          className="hover:text-white transition underline underline-offset-2 flex items-center gap-1 font-medium text-slate-300"
        >
          <Smartphone className="w-3 h-3 text-emerald-400 inline" />
          <span>Android App & Backup</span>
        </button>
      </footer>
    </div>
  );
}
