import React, { useState } from 'react';
import { ErrorCodeEntry } from '../types/index.ts';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { Bot, Send, Loader2, AlertCircle, Sparkles, Wrench, ShieldCheck, WifiOff } from 'lucide-react';

interface AIDiagnoseModalProps {
  initialEntry?: ErrorCodeEntry | null;
  onClose?: () => void;
}

export const AIDiagnoseModal: React.FC<AIDiagnoseModalProps> = ({
  initialEntry,
}) => {
  const isOnline = useOnlineStatus();
  const [burnerModel, setBurnerModel] = useState<string>(
    initialEntry ? `${initialEntry.system} (${initialEntry.burnerTypes.join(', ')})` : 'Weishaupt WL10 / W-FM 25'
  );
  const [errorCode, setErrorCode] = useState<string>(initialEntry ? initialEntry.code : '');
  const [symptoms, setSymptoms] = useState<string>(
    initialEntry ? `${initialEntry.title}: Flamme zündet kurz oder bricht nach wenigen Sekunden ab.` : ''
  );
  const [measuredValues, setMeasuredValues] = useState<string>('Öldruck: 11 bar, Vakuum: -0,2 bar');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [diagnosisResult, setDiagnosisResult] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setErrorMessage('Keine Internetverbindung im Heizungskeller. Bitte nutze die Offline-Fehlercode-Datenbank.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setDiagnosisResult(null);

    try {
      const response = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          burnerModel,
          errorCode,
          symptoms,
          measuredValues,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Fehler bei der Diagnose-Anfrage');
      }

      setDiagnosisResult(data.diagnosis);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Verbindungsfehler zum Diagnose-Server.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const setPreset = (presetModel: string, presetCode: string, presetSymp: string) => {
    setBurnerModel(presetModel);
    setErrorCode(presetCode);
    setSymptoms(presetSymp);
  };

  return (
    <div className="space-y-4">
      {/* Intro Box */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 shadow-sm text-slate-100">
        <div className="flex items-center gap-2.5 pb-2 border-b border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-red-600/20 text-red-400 border border-red-500/30 flex items-center justify-center">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Weishaupt KI-Servicemeister</h2>
            <p className="text-[11px] text-slate-400">Intelligente Fehleranalyse & Troubleshooting für atypische Symptome</p>
          </div>
        </div>

        {!isOnline && (
          <div className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-xs text-amber-300">
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <div>
              <span className="font-semibold">Offline-Modus aktiv:</span> Für die KI-Analyse ist kurzzeitiges Mobilfunknetz erforderlich. Alle Fehlercodes, Blinkcodes und Sollwerte im Tab „Fehlercodes“ funktionieren vollkommen offline!
            </div>
          </div>
        )}

        {/* Quick Presets */}
        <div className="mt-3">
          <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
            Typische Problemstellungen zum Schnellstart:
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPreset('WL20 mit W-FM 25', 'F21', 'Brenner startet morgens kalt nicht, nach 2x Entstören läuft er den ganzen Tag')}
              className="text-[11px] px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60"
            >
              Kaltstart-Abbruch Öl (WL20)
            </button>
            <button
              type="button"
              onClick={() => setPreset('WTC-GW 25 SCOT', 'F67', 'SCOT-Kalibrierung bricht bei 60% Gebläsedrehzahl ab, Ionisation springt')}
              className="text-[11px] px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60"
            >
              SCOT-Fehler (WTC-GW)
            </button>
            <button
              type="button"
              onClick={() => setPreset('WTC-GW 25 SCOT', 'F64', 'SCOT-Basiswert zu hoch, Kalibrierung bricht ab')}
              className="text-[11px] px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60"
            >
              F64 SCOT-Basiswert (WTC)
            </button>
            <button
              type="button"
              onClick={() => setPreset('WTC-GW 15 SCOT', 'F66', 'Kalibration wurde entgegen Anforderung nicht ausgeführt, Kessel schaltet wegen Übertemperatur ab')}
              className="text-[11px] px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60"
            >
              F66 Kalibration Abbruch (WTC)
            </button>
            <button
              type="button"
              onClick={() => setPreset('WG20 mit W-FM 20', 'F22', 'Luftdruckwächter schaltet sporadisch bei starkem Wind ab')}
              className="text-[11px] px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60"
            >
              Luftmangel bei Wind (WG20)
            </button>
          </div>
        </div>

        {/* Diagnose Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Brennertyp / Feuerungsmanager
              </label>
              <input
                type="text"
                value={burnerModel}
                onChange={(e) => setBurnerModel(e.target.value)}
                placeholder="z.B. Weishaupt WL10-B mit W-FM 25"
                required
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Angezeigter Code (optional)
              </label>
              <input
                type="text"
                value={errorCode}
                onChange={(e) => setErrorCode(e.target.value)}
                placeholder="z.B. F21, F22, 6x Blinken"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Genaue Symptome & Geräusche
            </label>
            <textarea
              rows={3}
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="Was passiert genau beim Start? Zündet die Flamme? Schlägt der Zündfunke hörbar über? Schaltet das Magnetventil? Gibt es Pfeifgeräusche?"
              required
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500 resize-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Vorliegende Messwerte (falls gemessen)
            </label>
            <input
              type="text"
              value={measuredValues}
              onChange={(e) => setMeasuredValues(e.target.value)}
              placeholder="z.B. Öldruck 12 bar, Vakuum -0,25 bar, Ionisation 14 µA, CO2 12,8%"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500"
            />
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading || !isOnline}
            className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold text-xs shadow-md transition flex items-center justify-center gap-2 active:scale-98"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analysiere Anlagendaten...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Experten-Diagnose anfordern</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Diagnosis Response */}
      {diagnosisResult && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 shadow-lg text-slate-100 space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Empfohlene Handlungsanweisung</h3>
          </div>

          <div className="prose prose-invert max-w-none text-xs text-slate-200 leading-relaxed whitespace-pre-line">
            {diagnosisResult}
          </div>
        </div>
      )}
    </div>
  );
};
