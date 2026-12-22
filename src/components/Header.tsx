import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { Download, WifiOff, Flame, BookOpen, FileText, Bot, HelpCircle, Share2, Smartphone } from 'lucide-react';

interface HeaderProps {
  activeTab: 'codes' | 'blink' | 'pdf' | 'notes' | 'ai';
  onSelectTab: (tab: 'codes' | 'blink' | 'pdf' | 'notes' | 'ai') => void;
  savedNotesCount: number;
  onOpenInstallGuide?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  savedNotesCount,
  onOpenInstallGuide,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  return (
    <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)] bg-slate-900/95 backdrop-blur-md border-b border-slate-800 shadow-md">
      {/* Top Banner / Brand */}
      <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-sm ring-1 ring-red-500/50">
            <Flame className="w-5 h-5 fill-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold tracking-wider text-base text-white">WEISHAUPT</span>
              <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-red-950/80 text-red-400 border border-red-800/60">
                Service
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Fehlercode & Diagnose Assistent</p>
          </div>
        </div>

        {/* Right action items: Online state & Windows/Android Guide & PWA Install */}
        <div className="flex items-center gap-2">
          {!isOnline && (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-medium animate-pulse">
              <WifiOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keller-Modus (Offline)</span>
            </div>
          )}

          {/* Windows 11 & Android Hub */}
          {onOpenInstallGuide && (
            <button
              onClick={onOpenInstallGuide}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700/80 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-medium active:scale-95 transition"
              title="Windows 11 & Android Installation & Datensicherung"
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              <span className="sm:hidden">App</span>
              <span className="hidden sm:inline">Android / Backup</span>
            </button>
          )}

          {/* PWA Install Button for Chrome/Android */}
          {isInstallable && !isInstalled && (
            <button
              onClick={install}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-medium shadow-sm active:scale-95 transition"
              title="Auf Startbildschirm installieren"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Installieren</span>
            </button>
          )}

          {/* iOS Install trigger */}
          {isIOS && !isInstalled && (
            <button
              onClick={() => setShowIOSGuide(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white text-xs font-medium active:scale-95 transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">App speichern</span>
            </button>
          )}
        </div>
      </div>

      {/* Primary Navigation Bar (Thumb-optimized mobile tabs) */}
      <div className="max-w-4xl mx-auto px-2 border-t border-slate-800/60 overflow-x-auto scrollbar-none">
        <nav className="flex space-x-1 py-1.5" aria-label="Tabs">
          <button
            onClick={() => onSelectTab('codes')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              activeTab === 'codes'
                ? 'bg-red-600/20 text-red-400 border border-red-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Fehlercodes</span>
          </button>

          <button
            onClick={() => onSelectTab('blink')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              activeTab === 'blink'
                ? 'bg-red-600/20 text-red-400 border border-red-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping inline-block mr-0.5" />
            <span>Blinkcodes</span>
          </button>

          <button
            onClick={() => onSelectTab('notes')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              activeTab === 'notes'
                ? 'bg-red-600/20 text-red-400 border border-red-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Notizen</span>
            {savedNotesCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] bg-slate-800 text-slate-300 font-bold border border-slate-700">
                {savedNotesCount}
              </span>
            )}
          </button>

          <button
            onClick={() => onSelectTab('pdf')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              activeTab === 'pdf'
                ? 'bg-red-600/20 text-red-400 border border-red-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Download className="w-4 h-4 rotate-180" />
            <span>PDF-Upload</span>
          </button>

          <button
            onClick={() => onSelectTab('ai')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              activeTab === 'ai'
                ? 'bg-red-600/20 text-red-400 border border-red-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Bot className="w-4 h-4" />
            <span>KI-Meister</span>
          </button>
        </nav>
      </div>

      {/* iOS Installation Instructions Modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl bg-slate-900 border border-slate-800 p-5 shadow-2xl text-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-red-500" />
                Auf iPhone / iPad installieren
              </h3>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>
            <div className="py-4 space-y-3 text-xs text-slate-300">
              <p>Damit die App im Heizungskeller ohne Internet funktioniert:</p>
              <div className="p-2.5 rounded-lg bg-slate-800/80 border border-slate-700/60 space-y-2">
                <p className="flex items-start gap-2">
                  <span className="font-bold text-red-400">1.</span>
                  <span>Unten in Safari auf das <strong>Teilen-Symbol</strong> tippen (Quadrat mit Pfeil nach oben).</span>
                </p>
                <p className="flex items-start gap-2">
                  <span className="font-bold text-red-400">2.</span>
                  <span>Im Menü nach unten scrollen und <strong>„Zum Home-Bildschirm“</strong> auswählen.</span>
                </p>
                <p className="flex items-start gap-2">
                  <span className="font-bold text-red-400">3.</span>
                  <span>Oben rechts auf <strong>„Hinzufügen“</strong> tippen.</span>
                </p>
              </div>
              <p className="text-[11px] text-slate-400">
                Die App öffnet sich danach wie eine native App direkt als Vollbild.
              </p>
            </div>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
            >
              Verstanden
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
