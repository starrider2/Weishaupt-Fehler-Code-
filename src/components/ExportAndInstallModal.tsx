import React, { useMemo, useRef, useState } from 'react';
import {
  Monitor,
  Smartphone,
  Download,
  Upload,
  Check,
  Copy,
  FileJson,
  X,
  Share2,
  CheckCircle2,
  WifiOff,
} from 'lucide-react';
import { ErrorCodeEntry, CustomCategoryItem, SavedPlantNote } from '../types/index.ts';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface ExportAndInstallModalProps {
  customCodes: ErrorCodeEntry[];
  codeOverrides: Record<string, ErrorCodeEntry>;
  categories: CustomCategoryItem[];
  deletedCodeIds?: string[];
  onImportBackup: (importedData: {
    customCodes?: ErrorCodeEntry[];
    codeOverrides?: Record<string, ErrorCodeEntry>;
    categories?: CustomCategoryItem[];
    blinkCounts?: number[];
    deletedCodeIds?: string[];
    plantNotes?: SavedPlantNote[];
  }) => void;
  onClose: () => void;
}

export const ExportAndInstallModal: React.FC<ExportAndInstallModalProps> = ({
  customCodes,
  codeOverrides,
  categories,
  deletedCodeIds,
  onImportBackup,
  onClose,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [activeSubTab, setActiveSubTab] = useState<'android' | 'backup' | 'windows'>('android');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentUrl = typeof window !== 'undefined' ? window.location.href.split('#')[0] : '';

  const localCounts = useMemo(() => {
    let blinkCountsCount = 0;
    let plantNotesCount = 0;
    try {
      const blinkRaw = localStorage.getItem('weishaupt_custom_blink_counts_v1');
      if (blinkRaw) {
        const parsed = JSON.parse(blinkRaw);
        if (Array.isArray(parsed)) blinkCountsCount = parsed.length;
      }
      const notesRaw = localStorage.getItem('weishaupt_plant_notes_v1');
      if (notesRaw) {
        const parsed = JSON.parse(notesRaw);
        if (Array.isArray(parsed)) plantNotesCount = parsed.length;
      }
    } catch {
      // ignore storage read errors
    }
    return {
      codes: customCodes.length,
      overrides: Object.keys(codeOverrides).length,
      categories: categories.length,
      blinkCounts: blinkCountsCount,
      notes: plantNotesCount,
    };
  }, [customCodes, codeOverrides, categories, importStatus]);

  const buildBackupPayload = () => {
    const blinkCountsStored = localStorage.getItem('weishaupt_custom_blink_counts_v1');
    const plantNotesStored = localStorage.getItem('weishaupt_plant_notes_v1');
    const deletedCodesStored = localStorage.getItem('weishaupt_deleted_code_ids_v1');

    return {
      app: 'Weishaupt Service Assistent',
      version: '2.1',
      exportDate: new Date().toISOString(),
      customCodes,
      codeOverrides,
      categories,
      deletedCodeIds:
        deletedCodeIds && deletedCodeIds.length > 0
          ? deletedCodeIds
          : deletedCodesStored
            ? JSON.parse(deletedCodesStored)
            : [],
      blinkCounts: blinkCountsStored ? JSON.parse(blinkCountsStored) : undefined,
      plantNotes: plantNotesStored ? JSON.parse(plantNotesStored) : undefined,
    };
  };

  const getBackupFileName = () =>
    `weishaupt-service-backup-${new Date().toISOString().slice(0, 10)}.json`;

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyUrl = async () => {
    if (navigator.clipboard && currentUrl) {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    }
  };

  const handleExportBackup = () => {
    try {
      const backupData = buildBackupPayload();
      const blob = new Blob([JSON.stringify(backupData, null, 2)], {
        type: 'application/json',
      });
      triggerDownload(blob, getBackupFileName());
      setImportStatus({
        type: 'success',
        message: `Backup erstellt: ${backupData.customCodes.length} Fehlercodes, ${backupData.categories.length} Kategorien${backupData.plantNotes?.length ? `, ${backupData.plantNotes.length} Notizen` : ''}.`,
      });
    } catch (e) {
      console.error('Export error', e);
      setImportStatus({
        type: 'error',
        message: 'Das Backup konnte nicht erstellt werden.',
      });
    }
  };

  const handleShareBackup = async () => {
    try {
      const backupData = buildBackupPayload();
      const filename = getBackupFileName();
      const blob = new Blob([JSON.stringify(backupData, null, 2)], {
        type: 'application/json',
      });
      const file = new File([blob], filename, { type: 'application/json' });

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Weishaupt Fehlercode-Backup',
          text: `Backup mit ${backupData.customCodes.length} Fehlercodes & ${backupData.categories.length} Kategorien für die Android-App.`,
          files: [file],
        });
        setImportStatus({
          type: 'success',
          message: 'Backup wurde zum Teilen übergeben.',
        });
      } else {
        triggerDownload(blob, filename);
        setImportStatus({
          type: 'info',
          message: 'Direktes Teilen wird hier nicht unterstützt – die Backup-Datei wurde stattdessen heruntergeladen.',
        });
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setImportStatus({
          type: 'error',
          message: 'Teilen fehlgeschlagen. Bitte „Backup herunterladen“ verwenden.',
        });
      }
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        const hasValidData =
          Array.isArray(parsed.customCodes) ||
          Array.isArray(parsed.categories) ||
          (parsed.codeOverrides && typeof parsed.codeOverrides === 'object') ||
          Array.isArray(parsed.blinkCounts) ||
          Array.isArray(parsed.plantNotes);

        if (hasValidData) {
          onImportBackup({
            customCodes: Array.isArray(parsed.customCodes) ? parsed.customCodes : undefined,
            codeOverrides: parsed.codeOverrides,
            categories: Array.isArray(parsed.categories) ? parsed.categories : undefined,
            blinkCounts: Array.isArray(parsed.blinkCounts) ? parsed.blinkCounts : undefined,
            deletedCodeIds: Array.isArray(parsed.deletedCodeIds) ? parsed.deletedCodeIds : undefined,
            plantNotes: Array.isArray(parsed.plantNotes) ? parsed.plantNotes : undefined,
          });

          const parts: string[] = [];
          if (Array.isArray(parsed.customCodes)) parts.push(`${parsed.customCodes.length} Fehlercodes`);
          if (Array.isArray(parsed.categories)) parts.push(`${parsed.categories.length} Kategorien`);
          if (Array.isArray(parsed.blinkCounts)) parts.push(`${parsed.blinkCounts.length} Blinkcodes`);
          if (Array.isArray(parsed.plantNotes)) parts.push(`${parsed.plantNotes.length} Notizen`);

          setImportStatus({
            type: 'success',
            message: `Erfolgreich importiert: ${parts.join(', ') || 'Daten aktualisiert'}.`,
          });
        } else {
          setImportStatus({
            type: 'error',
            message: 'Ungültiges Dateiformat. Bitte eine Weishaupt-Backup-JSON-Datei auswählen.',
          });
        }
      } catch {
        setImportStatus({
          type: 'error',
          message: 'Fehler beim Einlesen der Backup-Datei.',
        });
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl text-slate-100 flex flex-col my-auto max-h-[92vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-600/20 text-red-400 border border-red-500/30 flex items-center justify-center">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Eigenständige Android-App & Backup</h2>
              <p className="text-[11px] text-slate-400">
                Offline installieren, Einträge übertragen & direkt am Handy pflegen
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Schließen"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 p-1.5 gap-1 shrink-0">
          <button
            onClick={() => setActiveSubTab('android')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
              activeSubTab === 'android'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
            <span>Android App</span>
          </button>

          <button
            onClick={() => setActiveSubTab('backup')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
              activeSubTab === 'backup'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileJson className="w-3.5 h-3.5 text-amber-400" />
            <span>Backup / Transfer</span>
          </button>

          <button
            onClick={() => setActiveSubTab('windows')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
              activeSubTab === 'windows'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Monitor className="w-3.5 h-3.5 text-sky-400" />
            <span>Windows 11</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-3.5 flex-1 text-xs text-slate-300">
          {/* TAB: ANDROID APP */}
          {activeSubTab === 'android' && (
            <div className="space-y-3.5">
              {/* Installed badge or 1-Click Install CTA */}
              {isInstalled ? (
                <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-700/60 flex items-center gap-2.5 text-emerald-200">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div className="text-[11px] leading-relaxed">
                    <strong className="text-white block">Bereits als eigenständige App installiert</strong>
                    Du kannst alle Fehlercodes offline nutzen und jederzeit neue Codes direkt am Handy hinzufügen oder bearbeiten.
                  </div>
                </div>
              ) : isInstallable ? (
                <button
                  onClick={install}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white font-bold text-xs shadow-lg flex items-center justify-center gap-2 transition"
                >
                  <Download className="w-4 h-4" />
                  <span>Jetzt als Android-App installieren</span>
                </button>
              ) : null}

              <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-800/40 space-y-1.5">
                <h3 className="font-bold text-emerald-300 flex items-center gap-1.5 text-xs">
                  <WifiOff className="w-4 h-4 text-emerald-400" />
                  Vollständig eigenständig & offline im Heizungskeller
                </h3>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Nach der Installation läuft die App als Vollbild ohne Browser-Leiste, funktioniert komplett offline (inkl. PDF-Import) und speichert alle neu hinzugefügten Fehlercodes dauerhaft direkt auf deinem Handy.
                </p>
              </div>

              {/* Current URL bar with copy button */}
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                <div className="truncate text-[11px] text-slate-400 font-mono">
                  {currentUrl}
                </div>
                <button
                  onClick={handleCopyUrl}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 shrink-0"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUrl ? 'Kopiert!' : 'Link kopieren'}</span>
                </button>
              </div>

              {/* Way 1: Direct PWA Install */}
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                <div className="font-semibold text-white flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">Weg 1</span>
                  <span>Direkt über Chrome auf Android (Empfohlen)</span>
                </div>
                <ol className="text-[11px] text-slate-400 space-y-1.5 list-decimal pl-5 leading-relaxed">
                  <li>Öffne den Link oben in <strong>Google Chrome</strong> auf deinem Android-Handy.</li>
                  <li>Tippe oben rechts auf die <strong>drei Punkte (Menü)</strong>.</li>
                  <li>Wähle <strong>„App installieren“</strong> (oder <strong>„Zum Startbildschirm hinzufügen“</strong>).</li>
                  <li>Übertrage danach einmalig deine Einträge über den Tab <strong>„Backup / Transfer“</strong>.</li>
                </ol>
              </div>

              {/* Way 2: Generate APK via PWABuilder */}
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                <div className="font-semibold text-white flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold">Weg 2</span>
                  <span>Echte .APK-Installationsdatei erstellen (PWABuilder)</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Falls du eine klassische <strong>.apk</strong>-Datei zum Weitergeben oder Installieren möchtest:
                </p>
                <ol className="text-[11px] text-slate-400 space-y-1 list-decimal pl-5 leading-relaxed">
                  <li>Veröffentliche die App zuerst und kopiere den veröffentlichten HTTPS-Link.</li>
                  <li>Öffne am PC <strong>pwabuilder.com</strong> und füge dort den veröffentlichten Link ein.</li>
                  <li>Klicke auf <strong>„Package for Stores“ → „Android“</strong> und lade die fertige <strong>.apk</strong> herunter.</li>
                  <li>Installiere die .apk auf dem Android-Handy und importiere einmalig dein Backup (.json).</li>
                </ol>
              </div>
            </div>
          )}

          {/* TAB: BACKUP & TRANSFER */}
          {activeSubTab === 'backup' && (
            <div className="space-y-3.5">
              <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-800/40 space-y-1">
                <h3 className="font-bold text-amber-300 flex items-center gap-1.5 text-xs">
                  <FileJson className="w-4 h-4 text-amber-400" />
                  Alle vorhandenen Einträge auf Android übernehmen
                </h3>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Da deine Einträge lokal im Gerätespeicher liegen, sichere sie hier einmal als JSON-Datei und importiere sie auf dem Android-Handy – danach sind alle Fehlercodes, Kategorien, Blinkcodes & Notizen komplett auf dem Telefon.
                </p>
              </div>

              {/* Current local data summary */}
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-center">
                  <span className="block text-sm font-bold text-white font-mono">{localCounts.codes}</span>
                  <span className="text-[10px] text-slate-400">Codes</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-center">
                  <span className="block text-sm font-bold text-white font-mono">{localCounts.overrides}</span>
                  <span className="text-[10px] text-slate-400">Bearbeitet</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-center">
                  <span className="block text-sm font-bold text-white font-mono">{localCounts.categories}</span>
                  <span className="text-[10px] text-slate-400">Kategorien</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-center">
                  <span className="block text-sm font-bold text-white font-mono">{localCounts.blinkCounts}</span>
                  <span className="text-[10px] text-slate-400">Blinkcodes</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-center col-span-2 sm:col-span-1">
                  <span className="block text-sm font-bold text-white font-mono">{localCounts.notes}</span>
                  <span className="text-[10px] text-slate-400">Notizen</span>
                </div>
              </div>

              {/* Status info */}
              {importStatus && (
                <div
                  className={`p-2.5 rounded-lg border text-xs ${
                    importStatus.type === 'success'
                      ? 'bg-emerald-950/60 border-emerald-800 text-emerald-300'
                      : importStatus.type === 'error'
                        ? 'bg-red-950/60 border-red-800 text-red-300'
                        : 'bg-sky-950/60 border-sky-800 text-sky-300'
                  }`}
                >
                  {importStatus.message}
                </div>
              )}

              {/* Action buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <button
                  onClick={handleExportBackup}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 hover:bg-slate-800/50 flex flex-col items-center justify-center text-center gap-1.5 transition active:scale-95"
                >
                  <div className="w-9 h-9 rounded-full bg-red-600/20 text-red-400 flex items-center justify-center">
                    <Download className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-white block text-xs">Backup speichern</span>
                    <span className="text-[10px] text-slate-400">JSON herunterladen</span>
                  </div>
                </button>

                <button
                  onClick={handleShareBackup}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 hover:bg-slate-800/50 flex flex-col items-center justify-center text-center gap-1.5 transition active:scale-95"
                >
                  <div className="w-9 h-9 rounded-full bg-sky-600/20 text-sky-400 flex items-center justify-center">
                    <Share2 className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-white block text-xs">Backup teilen</span>
                    <span className="text-[10px] text-slate-400">WhatsApp / E-Mail</span>
                  </div>
                </button>

                <label className="p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 hover:bg-slate-800/50 flex flex-col items-center justify-center text-center gap-1.5 transition active:scale-95 cursor-pointer">
                  <div className="w-9 h-9 rounded-full bg-emerald-600/20 text-emerald-400 flex items-center justify-center">
                    <Upload className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-white block text-xs">Backup importieren</span>
                    <span className="text-[10px] text-slate-400">JSON einlesen</span>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-400 space-y-1">
                <span className="font-semibold text-slate-300 block">Schnellster Weg aufs Handy:</span>
                Klicke hier auf <strong>„Backup teilen“</strong> (oder herunterladen), sende die `.json`-Datei per WhatsApp/E-Mail an dich selbst, öffne die installierte Android-App und tippe auf <strong>„Backup importieren“</strong>.
              </div>
            </div>
          )}

          {/* TAB: WINDOWS 11 */}
          {activeSubTab === 'windows' && (
            <div className="space-y-3.5">
              <div className="p-3 rounded-xl bg-sky-950/30 border border-sky-800/40 space-y-1.5">
                <h3 className="font-bold text-sky-300 flex items-center gap-1.5 text-xs">
                  <Monitor className="w-4 h-4 text-sky-400" />
                  App auf Windows 11 als Desktop-App installieren
                </h3>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Du kannst diese App bequem am großen PC-Bildschirm unter Windows 11 nutzen, um Anleitungen zu lesen und Störcodes per Tastatur einzupflegen.
                </p>
              </div>

              <div className="space-y-2">
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                  <div className="font-semibold text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-[11px] font-bold">1</span>
                    <span>Installation über Microsoft Edge oder Chrome:</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed pl-7">
                    Klicke oben rechts in der <strong>Adressleiste</strong> des Browsers auf das Symbol mit dem Computer/Monitor oder Pfeil (<strong>„App installieren“</strong>).
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                  <div className="font-semibold text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-[11px] font-bold">2</span>
                    <span>Startmenü & Taskleiste:</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed pl-7">
                    Die App öffnet sich sofort in einem eigenen Fenster ohne Browser-Tabs und kann an die Taskleiste oder das Windows 11 Startmenü angeheftet werden.
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                  <div className="font-semibold text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-[11px] font-bold">3</span>
                    <span>Komplett offline einsatzbereit:</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed pl-7">
                    Dank integrierter Service-Worker-Technologie (PWA) startet die App auch dann, wenn der Windows-Laptop unterwegs im Keller kein WLAN hat.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-800 flex items-center justify-end shrink-0 bg-slate-900/50">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};
