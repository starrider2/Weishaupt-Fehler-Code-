import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Endpoint for extracting 3-column Weishaupt error code tables (Fehlercode | Ursache | Behebung)
app.post('/api/parse-table', async (req, res) => {
  try {
    const { text, pdfBase64, filename, defaultSystem } = req.body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: 'GEMINI_API_KEY nicht konfiguriert.'
      });
    }

    const ai = new GoogleGenAI({ apiKey });

    // Helper for sleep/backoff
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    const systemInstruction = `Du bist ein spezialisierter Assistent zur Extraktion technischer Fehlertabellen aus Weishaupt Brenner- und Heizungs-Anleitungen (insbesondere W-FM 50, W-FM 100, W-FM 25, W-FM 20, WTC, purflam, WL/WG).

WICHTIGE WEISHAUPT TABELLEN-FORMATE:

1. W-FM 50 (und W-FM 100/200) - 4 Spalten mit Diagnosecode:
Die Tabelle ist aufgeteilt in:
- Spalte 1: Fehlercode (z.B. F21, F28, F10, F11, 21, 28, 45, etc.)
- Spalte 2: Diagnosecode (z.B. 01, 02, 03, d01, d02, oder "01, 02", etc.)
- Spalte 3: Ursache
- Spalte 4: Behebung
WICHTIG FÜR W-FM 50:
- Bei Diagnosecode sind oft MEHRERE MÖGLICHKEITEN unter einem Fehlercode vorhanden!
- Oft ist die Zelle "Fehlercode" in der PDF verbunden oder nur in der ersten Zeile ausgefüllt, während in den Folgezeilen weitere Diagnosecodes (mit jeweiliger Ursache und Behebung) stehen.
- Führe alle Diagnosecodes für denselben Fehlercode zusammen!
- Erfasse das Feld "diagnoseCode" (z.B. "01, 02, 03")
- Erfasse das Feld "diagnosticOptions" als Array von Objekten:
  [
    { "code": "01", "cause": "Konkrete Ursache zu Diagnose 01", "remedy": "Konkrete Behebung zu Diagnose 01" },
    { "code": "02", "cause": "Konkrete Ursache zu Diagnose 02", "remedy": "Konkrete Behebung zu Diagnose 02" }
  ]
- In "causes" und "diagnosticSteps" sammelst du alle Ursachen und Schritte (gerne mit Kennzeichnung z.B. "[Diagnose 01] ...")

2. W-FM 25 & WTC - 3 Spalten:
- Spalte 1: Fehlercode (03h, Abh, 02h, 0Fh, 15h, 28h, F21, F64, F66, W12 etc.)
- Spalte 2: Ursache
- Spalte 3: Behebung
Die Fehlercodes beim W-FM 25 fangen NICHT zwingend mit einem 'F' an, sondern lauten oft "03h", "Abh", "02h" usw.

Deine Aufgabe:
Extrahiere JEDE Zeile der Fehlertabelle präzise. Fasse mehrzeiligen Text zusammen.
Gib ein valides JSON-Array zurück. Jedes Objekt muss folgende Felder haben:
- "code": String (z.B. "F21", "03h", "Abh", "28", "F64")
- "diagnoseCode": Optional String (z.B. "01", "02" oder "01, 02, 03" bei W-FM 50)
- "diagnosticOptions": Optional Array von { "code": string, "cause": string, "remedy": string } bei mehreren Möglichkeiten
- "title": String (Kurze Bezeichnung oder Hauptursache)
- "causes": Array von Strings (Ursachen)
- "diagnosticSteps": Array von Strings (Konkrete Abhilfeschritte aus der Spalte "Behebung")
- "resetProcedure": String (z.B. "Entstörtaste am W-FM ca. 1 Sekunde drücken")
- "system": String (z.B. "${defaultSystem || 'W-FM 50'}")
- "systemCategory": String ("w-fm-50-200" | "w-fm-25" | "w-fm-20" | "w-fm-05-10" | "wtc" | "blinkcode")`;

    const userPrompt = `Extrahiere alle Fehlercodes aus diesem Dokument bzw. Text (${filename || 'Weishaupt Dokument'}):
Erkenne tabellarische Formate wie:
- 4-spaltig (Fehlercode | Diagnosecode | Ursache | Behebung) mit mehreren Möglichkeiten bei Diagnosecode (W-FM 50)
- 3-spaltig (Fehlercode | Ursache | Behebung) (W-FM 25 / WTC)
Extrahiere alle Einträge vollständig und strukturiert.`;

    // Strategy: Extracted text is 100x lighter than multi-megabyte PDF base64 and virtually never hits 503 high-demand errors!
    // If text is provided with sufficient content, try text-based extraction first.
    // Otherwise or on failure, fall back to multimodal PDF base64.
    const createParts = (usePdfBase64: boolean) => {
      const parts: any[] = [{ text: `${systemInstruction}\n\n${userPrompt}` }];
      if (usePdfBase64 && pdfBase64) {
        parts.push({
          inlineData: {
            mimeType: 'application/pdf',
            data: pdfBase64
          }
        });
      } else if (text && text.trim().length > 20) {
        // Send up to 60,000 characters of clean text
        parts.push({
          text: `--- DOKUMENTEN-TEXT ---\n${text.slice(0, 60000)}\n--- ENDE DOKUMENTEN-TEXT ---`
        });
      } else if (pdfBase64) {
        parts.push({
          inlineData: {
            mimeType: 'application/pdf',
            data: pdfBase64
          }
        });
      }
      return parts;
    };

    const hasExtractedText = Boolean(text && text.trim().length > 100);
    const executionAttempts: { usePdf: boolean; model: string }[] = [];

    // If we have extracted text from the browser's PDF.js, try text first with gemini-3.8-flash, then gemini-3.1-flash-lite
    if (hasExtractedText) {
      executionAttempts.push(
        { usePdf: false, model: 'gemini-3.8-flash' },
        { usePdf: false, model: 'gemini-3.1-flash-lite' },
        { usePdf: false, model: 'gemini-flash-latest' }
      );
    }
    // Also add PDF multimodal attempts if pdfBase64 is present
    if (pdfBase64) {
      executionAttempts.push(
        { usePdf: true, model: 'gemini-3.8-flash' },
        { usePdf: true, model: 'gemini-3.1-flash-lite' },
        { usePdf: true, model: 'gemini-flash-latest' }
      );
    }

    if (executionAttempts.length === 0) {
      return res.status(400).json({ error: 'Weder Text noch PDF übergeben.' });
    }

    let reply = '';
    let lastError: unknown = null;

    for (let i = 0; i < executionAttempts.length; i++) {
      const attempt = executionAttempts[i];
      try {
        const parts = createParts(attempt.usePdf);
        const response = await ai.models.generateContent({
          model: attempt.model,
          contents: [{ role: 'user', parts }],
          config: {
            responseMimeType: 'application/json'
          }
        });

        reply = response.text || '[]';
        if (reply && reply.trim() !== '[]') {
          break; // Succeeded!
        }
      } catch (err: any) {
        lastError = err;
        console.warn(`Extraction attempt ${i + 1}/${executionAttempts.length} (${attempt.model}, pdf=${attempt.usePdf}) failed:`, err?.message || err);

        // If it's a 503 (high demand) or 429 (rate limit), wait with exponential backoff before the next attempt
        const errStr = JSON.stringify(err?.message || err || '');
        if (errStr.includes('503') || errStr.includes('UNAVAILABLE') || errStr.includes('429')) {
          await sleep(600 * (i + 1));
        }
      }
    }

    if (!reply && lastError) {
      const errStr = String((lastError as any)?.message || lastError || '');
      if (errStr.includes('503') || errStr.includes('high demand') || errStr.includes('UNAVAILABLE')) {
        return res.status(503).json({
          error: 'Die Gemini-Server von Google sind momentan stark ausgelastet (Fehler 503). Bitte versuche es in wenigen Sekunden nochmals oder nutze den Offline-Parser.'
        });
      }
      if (errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED')) {
        return res.status(429).json({
          error: 'Das Kontingent für KI-Anfragen ist kurzzeitig erschöpft (Fehler 429). Bitte einen kurzen Moment warten.'
        });
      }
      return res.status(500).json({
        error: 'Die KI konnte die Tabelle nicht verarbeiten. Bitte nutze den Tab „Tabelle / Text einfügen“ für den Offline-Betrieb.'
      });
    }

    let parsed: any[] = [];
    try {
      const json = JSON.parse(reply);
      if (Array.isArray(json)) {
        parsed = json;
      } else if (typeof json === 'object' && json !== null) {
        const obj = json as Record<string, any>;
        const key = Object.keys(obj).find((k) => Array.isArray(obj[k]));
        if (key && Array.isArray(obj[key])) {
          parsed = obj[key];
        }
      }
    } catch (e) {
      console.error('Failed to parse JSON response:', reply);
      return res.status(500).json({ error: 'Antwort konnte nicht als JSON geparst werden.' });
    }

    return res.json({ codes: parsed });
  } catch (error: unknown) {
    console.error('AI parse-table error:', error);
    const msg = error instanceof Error ? error.message : 'Fehler bei der Tabellenextraktion';
    return res.status(500).json({ error: msg });
  }
});

// Proxy endpoint for Gemini AI diagnosis
app.post('/api/diagnose', async (req, res) => {
  try {
    const { burnerModel, errorCode, symptoms, measuredValues } = req.body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: 'GEMINI_API_KEY nicht auf dem Server konfiguriert.'
      });
    }

    const ai = new GoogleGenAI({ apiKey });

    const systemPrompt = `Du bist ein erfahrener Weishaupt Kundendienst-Meister und Experte für Öl- und Gasfeuerungsanlagen (W-FM 05, W-FM 10/20, W-FM 25, W-FM 50/100, WTC Brennwert, WL/WG-Reihe, purflam).
Ein Servicetechniker steht vor Ort an einer Kundenanlage und benötigt präzise, sicherheitsbewusste und praxisorientierte Diagnose-Hilfe.

Antworte strukturiert auf Deutsch:
1. Sofortige Sicherheits- und Gefahrenhinweise (z.B. Gasaustritt, Ölleckage, 230V Hochspannung am Zündtrafo).
2. Wahrscheinlichste Fehlerursache bezogen auf die konkreten Symptome und Messwerte.
3. Systematische Prüfschritte der Reihe nach (Was zuerst mit Messgerät/Manometer messen? Welche Sollwerte?).
4. Spezifische Weishaupt-Eigenheiten (z.B. KLC Flammenfühler Polarität, SCOT-Elektrodenverschleiß, Ölvorwärmer-Kaltstartverhalten, Luftdruckwächter Schaltpunkte).
5. Empfohlene Ersatzteile / Artikelbezeichnungen (z.B. Magnetventilspule, Düse, Zündelektrodenblock).

Halte dich kurz, direkt und für den Heizungskeller optimiert (kein unnötiges Fachchinesisch, nummerierte Listen, fette Werte).`;

    const userMessage = `Anlagendaten:
- Brennermodell / Feuerungsmanager: ${burnerModel || 'Nicht spezifiziert (Weishaupt)'}
- Angezeigter Fehlercode / Blinkcode: ${errorCode || 'Kein fester Code'}
- Symptome & Fehlerbild: ${symptoms || 'Keine Angabe'}
- Vorliegende Messwerte (z.B. Öldruck, Ionisationsstrom, Abgaswerte): ${measuredValues || 'Keine Messwerte angegeben'}`;

    let reply = '';
    const modelsToTry = ['gemini-3.8-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];
    let lastError: unknown = null;

    for (const model of modelsToTry) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [
            { role: 'user', parts: [{ text: `${systemPrompt}\n\n${userMessage}` }] }
          ]
        });
        reply = response.text || '';
        if (reply) break;
      } catch (err) {
        lastError = err;
        console.warn(`Diagnose model ${model} failed, trying fallback:`, err);
      }
    }

    if (!reply && lastError) {
      throw lastError;
    }

    return res.json({ diagnosis: reply || 'Keine Antwort vom Diagnose-Dienst erhalten.' });
  } catch (error: unknown) {
    console.error('AI diagnosis error:', error);
    const msg = error instanceof Error ? error.message : 'Interner Diagnose-Fehler';
    return res.status(500).json({ error: msg });
  }
});

// Setup Vite middleware in dev or static files in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true }
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Weishaupt Applet Server running on port ${PORT}`);
  });
}

startServer();
