import * as pdfjsLib from 'pdfjs-dist';
import { ErrorCodeEntry, DiagnosticOption } from '../types/index.ts';
import { 
  normalizeErrorCode, 
  getNormalizedSearchKey, 
  matchesNormalizedCode 
} from './codeNormalization.ts';

export { normalizeErrorCode, getNormalizedSearchKey, matchesNormalizedCode };

// Configure pdfjs worker using standard local Vite asset URL (100% offline, no external CDN 404s)
if (typeof window !== 'undefined') {
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  } catch (e) {
    console.warn('Could not set worker URL via import.meta.url, falling back to local path', e);
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/node_modules/pdfjs-dist/build/pdf.worker.min.mjs';
  }
}

export interface ParseResult {
  text: string;
  pageCount: number;
  extractedCodes: ErrorCodeEntry[];
}

/**
 * Converts a File object to base64 string
 */
export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

/**
 * Calls server-side Gemini 2.5 Flash endpoint to intelligently parse 3-column tables
 * (Fehlercode | Ursache | Behebung) from PDF or raw text.
 */
export async function requestAITableExtraction(options: {
  text?: string;
  pdfBase64?: string;
  filename?: string;
  defaultSystem?: string;
}): Promise<ErrorCodeEntry[]> {
  const response = await fetch('/api/parse-table', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });

  if (!response.ok) {
    let errMessage = `Server meldete Fehler ${response.status}`;
    try {
      const data = await response.json();
      if (data && data.error) {
        errMessage = typeof data.error === 'string' ? data.error : JSON.stringify(data.error);
      }
    } catch {
      // Use fallback error message
    }

    if (errMessage.includes('"code":503') || errMessage.includes('503') || errMessage.includes('UNAVAILABLE') || errMessage.includes('high demand')) {
      errMessage = 'Die KI-Server von Google sind momentan stark ausgelastet (Fehler 503). Bitte warte wenige Sekunden und versuche es erneut, oder nutze den Offline-Parser.';
    } else if (errMessage.includes('"code":429') || errMessage.includes('429') || errMessage.includes('RESOURCE_EXHAUSTED')) {
      errMessage = 'Das KI-Kontingent ist kurzzeitig erschöpft (Fehler 429). Bitte einen kurzen Moment warten.';
    }
    throw new Error(errMessage);
  }

  const result = await response.json();
  const rawCodes = result.codes || [];

  return rawCodes.map((item: any, idx: number) => {
    const rawCode = item.code || `F${idx + 1}`;
    const code = normalizeErrorCode(rawCode);
    const normKey = getNormalizedSearchKey(code);
    const title = item.title || (item.causes && item.causes[0]) || `Störung ${code}`;
    const causes: string[] = Array.isArray(item.causes)
      ? item.causes
      : typeof item.causes === 'string'
      ? [item.causes]
      : [];
    const steps: string[] = Array.isArray(item.diagnosticSteps)
      ? item.diagnosticSteps
      : typeof item.diagnosticSteps === 'string'
      ? [item.diagnosticSteps]
      : [];

    const diagCode = item.diagnoseCode || 
      (Array.isArray(item.diagnosticOptions) && item.diagnosticOptions.length > 0
        ? Array.from(new Set(item.diagnosticOptions.map((o: any) => String(o.code || '').trim()).filter(Boolean))).join(', ')
        : undefined);

    const diagnosticOptions = Array.isArray(item.diagnosticOptions) && item.diagnosticOptions.length > 0
      ? item.diagnosticOptions.map((opt: any) => ({
          code: String(opt.code || '').trim(),
          cause: String(opt.cause || '').trim(),
          remedy: String(opt.remedy || opt.action || opt.step || '').trim(),
        })).filter((o: any) => o.code || o.cause)
      : undefined;

    let systemName = item.system || options.defaultSystem;
    let category = item.systemCategory;

    if (!systemName) {
      if (diagCode || (diagnosticOptions && diagnosticOptions.length > 0) || (options.filename && /50|100|200/i.test(options.filename))) {
        systemName = 'W-FM 50';
        category = 'w-fm-50-200';
      } else {
        systemName = 'W-FM 25';
        category = 'w-fm-25';
      }
    }

    return {
      id: `ai_${normKey.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}_${idx}`,
      code,
      subCode: normKey,
      diagnoseCode: diagCode,
      diagnosticOptions,
      system: systemName,
      systemCategory: category || 'w-fm-50-200',
      title,
      severity: code.startsWith('W') && !code.endsWith('h') ? 'warnung' : 'kritisch',
      burnerTypes: ['Weishaupt Brenner'],
      fuel: 'Öl/Gas',
      description: `Automatisch aus Weishaupt-Tabelle (${options.filename || 'PDF'}) extrahiert.`,
      causes: causes.length > 0 ? causes : ['Ursache laut Weishaupt Anleitung prüfen.'],
      diagnosticSteps: steps.length > 0
        ? steps.map((s, stepIdx) => ({
            step: stepIdx + 1,
            instruction: s,
          }))
        : [{ step: 1, instruction: 'Prüf- und Entstörschritte laut Handbuch durchführen.' }],
      resetProcedure: item.resetProcedure || 'Entstörtaste am Feuerungsmanager ca. 1 Sekunde drücken.',
      isCustom: true,
      sourceDocument: options.filename || 'KI Tabellen-Extraktion',
    } as ErrorCodeEntry;
  });
}

/**
 * Detects if a text token is an error code.
 * Specifically supports Weishaupt W-FM 25 fault codes (03h, Abh, 02h, 0Fh, 15h, etc.)
 * as well as classic F/W codes, Blinkcodes, and decimal numbers.
 */
export function isLikelyErrorCode(str: string): boolean {
  const t = str.trim();
  if (!t || t.length > 15) return false;

  // Ignore typical German table header / instruction words
  const ignoreWords = /^(fehlercode|fehler-code|störcode|stör-code|störung|code|anzeige|diagnose|diagnosecode|ursache|behebung|abhilfe|beseitigung|maßnahme|tabelle|seite|kapitel|burner|brenner|weishaupt|status|meldung|nr|nr\.|position|pos)$/i;
  if (ignoreWords.test(t)) return false;

  // 1. W-FM Hex-codes with trailing 'h' (e.g. 03h, Abh, 02h, 0Fh, FFh, A1h, B2h, 15h, 28h, 34h, etc.)
  if (/^[0-9A-Za-z]{2,4}h$/i.test(t)) return true;

  // 2. Weishaupt W-FM abbreviations: Abh, OFF, Loc, Loc.c, rSt, bLn, Err
  if (/^(abh|off|loc|loc\.?\s*c?\s*[0-9a-z]*|err\s*\d*|rst|bln)$/i.test(t)) return true;

  // 3. Classical F-Codes (e.g. F21, F28, F64) & W-Codes (e.g. W12, W15)
  if (/^[FWfw][0-9]{1,3}$/i.test(t)) return true;

  // 4. Blink codes (e.g. 2x, 3x, 2x Blinken)
  if (/^[0-9]{1,2}x(\s*blinken?)?$/i.test(t)) return true;

  // 5. Plain numbers in column 1 (e.g. 01, 02, 03, 15, 21, 64)
  if (/^[0-9]{1,3}$/.test(t)) return true;

  // 6. Alphanumeric 2-4 chars without spaces (e.g. A0, A1, B3, C1, E4, F1, 1A)
  if (/^[A-Za-z0-9]{2,5}$/.test(t) && !/^(der|die|das|und|von|für|bei|mit|auf|aus|eine|ein)$/i.test(t)) return true;

  return false;
}

/**
 * Detects if a text token is a W-FM 50 diagnostic code (Diagnosecode).
 * Examples: "01", "02", "d01", "d02", "01, 02", "01 - 04", "01 / 02", "d1"
 */
export function isLikelyDiagnoseCode(str: string): boolean {
  const t = str.trim();
  if (!t || t.length > 30) return false;

  const ignoreWords = /^(diagnose|diagnosecode|diag|diag\.|code|ursache|behebung|pos|nr|nr\.|seite|tabelle|abbildung)$/i;
  if (ignoreWords.test(t)) return false;

  // e.g. "01", "02", "d01", "d1", "01, 02", "01, 02, 03", "01 - 04", "01 / 02"
  if (/^d?[0-9]{1,3}(\s*[,-/]\s*d?[0-9]{1,3})*$/i.test(t)) return true;

  // Hex style diagnostic codes e.g. "0F", "A1", "01h"
  if (/^[0-9A-Fa-f]{1,3}h?(\s*[,-/]\s*[0-9A-Fa-f]{1,3}h?)*$/.test(t)) return true;

  return false;
}

interface RawTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface LineOfText {
  y: number;
  items: RawTextItem[];
  fullLineText: string;
}

/**
 * Extracts structured text and detects 4-column (W-FM 50: Fehlercode | Diagnosecode | Ursache | Behebung)
 * or 3-column (W-FM 25: Fehlercode | Ursache | Behebung) tables using physical (x, y) coordinates from PDF text items.
 */
export async function extractTextFromPDF(
  file: File
): Promise<{ text: string; pageCount: number; extractedCodes: ErrorCodeEntry[] }> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer,
    useSystemFonts: true,
  });

  const pdfDoc = await loadingTask.promise;
  const pageCount = pdfDoc.numPages;

  let fullText = '';
  const allExtractedCodes: ErrorCodeEntry[] = [];

  // Track global table column bounds across pages
  let detectedXCode = 0;
  let detectedXDiag = 0;
  let detectedXCause = 0;
  let detectedXAction = 0;
  let is4ColumnMode = false;
  let hasCalibratedColumns = false;

  let currentCode = '';
  let currentSubCode = '';
  let currentDiagCodes: string[] = [];
  let currentDiagnosticOptions: DiagnosticOption[] = [];
  let currentTitle = '';
  let currentCauses: string[] = [];
  let currentSteps: string[] = [];

  const finalizeCodeEntry = () => {
    if (currentCode.trim()) {
      const normalizedCode = normalizeErrorCode(currentCode.trim());
      const normKey = getNormalizedSearchKey(normalizedCode);
      const id = `pdf_${normKey.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

      // Infer system category - W-FM 50 handles diagnostic codes; W-FM 25 handles hex codes (03h, Abh, 02h)
      let category = 'w-fm-25';
      let systemName = 'W-FM 25';

      const hasDiag = currentDiagCodes.length > 0 || currentDiagnosticOptions.length > 0;
      const isFileWfm50 = /50|100|200/i.test(file.name);

      if (hasDiag || isFileWfm50) {
        category = 'w-fm-50-200';
        systemName = 'W-FM 50';
      } else if (normalizedCode.endsWith('h') || normalizedCode.toUpperCase() === 'ABH') {
        category = 'w-fm-25';
        systemName = 'W-FM 25';
      } else if (normalizedCode.startsWith('W') || /WTC|Brennwert|SCOT/i.test(currentTitle)) {
        category = 'wtc';
        systemName = 'WTC Brennwert';
      } else if (/blink/i.test(normalizedCode) || /\d+x/i.test(normalizedCode)) {
        category = 'blinkcode';
        systemName = 'Blinkcode';
      } else if (/loc/i.test(normalizedCode) || /w-fm\s*(50|100|200)/i.test(currentTitle)) {
        category = 'w-fm-50-200';
        systemName = 'W-FM 50/100/200';
      } else if (/w-fm\s*20\b/i.test(currentTitle)) {
        category = 'w-fm-20';
        systemName = 'W-FM 20';
      }

      const joinedDiagCode = currentDiagCodes.length > 0
        ? Array.from(new Set(currentDiagCodes.map((d) => d.trim()).filter(Boolean))).join(', ')
        : undefined;

      // Format diagnostic steps from action column
      const diagnosticSteps = currentSteps.length > 0
        ? currentSteps.map((step, idx) => ({
            step: idx + 1,
            instruction: step.trim(),
          }))
        : [{ step: 1, instruction: 'Sicht- und Funktionsprüfung laut Anleitung durchführen.' }];

      // Check if entry with same normalized key already exists in this PDF batch
      const existing = allExtractedCodes.find((c) => getNormalizedSearchKey(c.code) === normKey);
      if (existing) {
        for (const c of currentCauses) {
          if (!existing.causes.includes(c)) existing.causes.push(c);
        }
        for (const s of diagnosticSteps) {
          if (!existing.diagnosticSteps.some((ds) => ds.instruction === s.instruction)) {
            existing.diagnosticSteps.push({
              step: existing.diagnosticSteps.length + 1,
              instruction: s.instruction,
            });
          }
        }
        if (currentDiagnosticOptions.length > 0) {
          existing.diagnosticOptions = existing.diagnosticOptions || [];
          for (const opt of currentDiagnosticOptions) {
            if (!existing.diagnosticOptions.some((o) => o.code === opt.code)) {
              existing.diagnosticOptions.push(opt);
            }
          }
        }
        if (joinedDiagCode) {
          existing.diagnoseCode = existing.diagnoseCode 
            ? `${existing.diagnoseCode}, ${joinedDiagCode}`
            : joinedDiagCode;
        }
      } else {
        allExtractedCodes.push({
          id,
          code: normalizedCode,
          subCode: normKey,
          diagnoseCode: joinedDiagCode,
          diagnosticOptions: currentDiagnosticOptions.length > 0 ? currentDiagnosticOptions : undefined,
          system: systemName,
          systemCategory: category,
          title: currentTitle.trim() || `Störung ${normalizedCode}`,
          severity: normalizedCode.startsWith('W') && !normalizedCode.endsWith('h') ? 'warnung' : 'kritisch',
          burnerTypes: ['Weishaupt Brenner'],
          fuel: 'Öl/Gas',
          description: `Aus PDF-Handbuch „${file.name}“ extrahiert.`,
          causes: currentCauses.length > 0 ? currentCauses : ['Ursache laut Dokumentation prüfen.'],
          diagnosticSteps,
          resetProcedure: 'Entstörtaste am Feuerungsmanager ca. 1 Sekunde drücken.',
          isCustom: true,
          sourceDocument: file.name,
        });
      }
    }

    currentCode = '';
    currentSubCode = '';
    currentDiagCodes = [];
    currentDiagnosticOptions = [];
    currentTitle = '';
    currentCauses = [];
    currentSteps = [];
  };

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();
    const viewport = page.getViewport({ scale: 1.0 });
    const pageWidth = viewport.width;

    // 1. Gather all non-empty text items with coordinates
    const items: RawTextItem[] = [];
    for (const rawItem of textContent.items as any[]) {
      if (!rawItem.str || !rawItem.str.trim()) continue;
      items.push({
        str: rawItem.str,
        x: rawItem.transform[4],
        y: rawItem.transform[5],
        width: rawItem.width || 0,
        height: rawItem.height || 0,
      });
    }

    // 2. Group items into visual lines (tolerance of 3.8 points)
    const lines: LineOfText[] = [];
    items.sort((a, b) => b.y - a.y);

    for (const item of items) {
      let matchedLine = lines.find((l) => Math.abs(l.y - item.y) <= 3.8);
      if (!matchedLine) {
        matchedLine = { y: item.y, items: [], fullLineText: '' };
        lines.push(matchedLine);
      }
      matchedLine.items.push(item);
    }

    // Sort lines top to bottom (Y descending in PDF)
    lines.sort((a, b) => b.y - a.y);

    // Within each line, sort items left to right (X ascending)
    for (const line of lines) {
      line.items.sort((a, b) => a.x - b.x);
      line.fullLineText = line.items.map((i) => i.str).join(' ');
      fullText += line.fullLineText + '\n';
    }

    // 3. Detect column headers if present on this page
    // 4-column: Fehlercode | Diagnosecode | Ursache | Behebung
    // 3-column: Fehlercode | Ursache | Behebung
    for (const line of lines) {
      const lower = line.fullLineText.toLowerCase();
      const hasCodeHeader = lower.includes('fehlercode') || lower.includes('störcode') || (lower.includes('code') && !lower.includes('diagnosecode')) || lower.includes('störung') || lower.includes('anzeige');
      const hasDiagHeader = lower.includes('diagnosecode') || lower.includes('diagnose') || lower.includes('diag.-code') || lower.includes('diag-code') || lower.includes('diag');
      const hasCauseHeader = lower.includes('ursache') || lower.includes('grund');
      const hasActionHeader = lower.includes('behebung') || lower.includes('abhilfe') || lower.includes('beseitigung') || lower.includes('maßnahme');

      if (hasCodeHeader && hasDiagHeader && hasCauseHeader) {
        is4ColumnMode = true;
        for (const it of line.items) {
          const itLower = it.str.toLowerCase();
          if (itLower.includes('fehlercode') || (itLower.includes('code') && !itLower.includes('diag')) || itLower.includes('störung') || itLower.includes('anzeige')) {
            detectedXCode = it.x;
          } else if (itLower.includes('diagnose') || itLower.includes('diag')) {
            detectedXDiag = it.x;
          } else if (itLower.includes('ursache') || itLower.includes('grund')) {
            detectedXCause = it.x;
          } else if (itLower.includes('behebung') || itLower.includes('abhilfe') || itLower.includes('beseitigung') || itLower.includes('maßnahme')) {
            detectedXAction = it.x;
          }
        }

        if (detectedXDiag > detectedXCode && detectedXCause > detectedXDiag) {
          hasCalibratedColumns = true;
          if (detectedXAction <= detectedXCause) {
            detectedXAction = detectedXCause + (pageWidth - detectedXCause) * 0.5;
          }
        }
      } else if (hasCodeHeader && hasCauseHeader && !is4ColumnMode) {
        for (const it of line.items) {
          const itLower = it.str.toLowerCase();
          if (itLower.includes('fehlercode') || itLower.includes('code') || itLower.includes('störung') || itLower.includes('störcode') || itLower.includes('anzeige')) {
            detectedXCode = it.x;
          } else if (itLower.includes('ursache')) {
            detectedXCause = it.x;
          } else if (itLower.includes('behebung') || itLower.includes('abhilfe') || itLower.includes('beseitigung') || itLower.includes('maßnahme')) {
            detectedXAction = it.x;
          }
        }

        if (detectedXCause > detectedXCode) {
          hasCalibratedColumns = true;
          if (detectedXAction <= detectedXCause) {
            detectedXAction = detectedXCause + (pageWidth - detectedXCause) * 0.5;
          }
        }
      }
    }

    // Default column boundaries based on mode
    let colCodeMaxX = 0;
    let colDiagMaxX = 0;
    let colCauseMaxX = 0;

    if (is4ColumnMode) {
      colCodeMaxX = hasCalibratedColumns && detectedXDiag > 0
        ? (detectedXCode + detectedXDiag) / 2
        : pageWidth * 0.18;
      colDiagMaxX = hasCalibratedColumns && detectedXCause > 0
        ? (detectedXDiag + detectedXCause) / 2
        : pageWidth * 0.36;
      colCauseMaxX = hasCalibratedColumns && detectedXAction > 0
        ? (detectedXCause + detectedXAction) / 2
        : pageWidth * 0.68;
    } else {
      colCodeMaxX = hasCalibratedColumns && detectedXCause > 0
        ? (detectedXCode + detectedXCause) / 2
        : pageWidth * 0.22;
      colCauseMaxX = hasCalibratedColumns && detectedXAction > detectedXCause
        ? (detectedXCause + detectedXAction) / 2
        : pageWidth * 0.60;
    }

    // 4. Parse rows based on column positions
    const codePattern = /^(F[0-9]{1,3}|W[0-9]{1,2}|Loc\.?\s*c?\s*[0-9A-Z]+|[0-9A-Za-z]{2,4}h|Abh|[0-9]{1,2}x|[0-9]{2})$/i;
    const inlineCodePattern = /\b(F[0-9]{1,3}|W[0-9]{1,2}|Loc\.?\s*c?\s*[0-9A-Z]+|[0-9A-Za-z]{2,4}h|Abh)\b/i;

    for (const line of lines) {
      const lineStr = line.fullLineText.trim();
      if (!lineStr) continue;

      // Skip table header lines
      const lower = lineStr.toLowerCase();
      if (
        (lower.includes('fehlercode') || lower.includes('störcode') || lower.includes('code')) &&
        (lower.includes('ursache') || lower.includes('behebung') || lower.includes('abhilfe'))
      ) {
        continue;
      }

      // Group items on this line into columns
      let colCodeText = '';
      let colDiagText = '';
      let colCauseText = '';
      let colActionText = '';

      if (is4ColumnMode) {
        for (const it of line.items) {
          const str = it.str.trim();
          if (!str) continue;

          if (it.x < colCodeMaxX) {
            colCodeText += (colCodeText ? ' ' : '') + str;
          } else if (it.x < colDiagMaxX) {
            colDiagText += (colDiagText ? ' ' : '') + str;
          } else if (it.x < colCauseMaxX) {
            colCauseText += (colCauseText ? ' ' : '') + str;
          } else {
            colActionText += (colActionText ? ' ' : '') + str;
          }
        }
      } else {
        for (const it of line.items) {
          const str = it.str.trim();
          if (!str) continue;

          if (it.x < colCodeMaxX) {
            colCodeText += (colCodeText ? ' ' : '') + str;
          } else if (it.x < colCauseMaxX) {
            colCauseText += (colCauseText ? ' ' : '') + str;
          } else {
            colActionText += (colActionText ? ' ' : '') + str;
          }
        }
      }

      // Check if colCodeText has an error code (03h, Abh, 02h, F28, etc.)
      const trimmedCode = colCodeText.trim();
      const codeMatch = isLikelyErrorCode(trimmedCode)
        ? [trimmedCode, trimmedCode]
        : (trimmedCode.match(codePattern) || trimmedCode.match(inlineCodePattern));

      const trimmedDiag = colDiagText.trim();
      const hasValidDiag = isLikelyDiagnoseCode(trimmedDiag);

      if (codeMatch) {
        // New error code row detected!
        finalizeCodeEntry();

        currentCode = codeMatch[1].replace(/\s+/g, ' ').toUpperCase();
        currentSubCode = currentCode.replace(/[^0-9]/g, '') || currentCode;

        if (trimmedDiag) {
          currentDiagCodes.push(trimmedDiag);
          currentDiagnosticOptions.push({
            code: trimmedDiag,
            cause: colCauseText || 'Ursache laut Handbuch',
            remedy: colActionText || 'Prüfung laut Handbuch',
          });
        }

        if (colCauseText) {
          currentTitle = colCauseText;
          currentCauses.push(trimmedDiag ? `[Diagnose ${trimmedDiag}] ${colCauseText}` : colCauseText);
        }
        if (colActionText) {
          currentSteps.push(trimmedDiag ? `[Diagnose ${trimmedDiag}] ${colActionText}` : colActionText);
        }
      } else if (currentCode && hasValidDiag && trimmedDiag) {
        // Crucial W-FM 50 case: Fehlercode cell is merged or blank, but a new Diagnosecode appears!
        // This is another diagnostic possibility for the same active Fehlercode!
        currentDiagCodes.push(trimmedDiag);
        currentDiagnosticOptions.push({
          code: trimmedDiag,
          cause: colCauseText || '',
          remedy: colActionText || '',
        });

        if (colCauseText) {
          currentCauses.push(`[Diagnose ${trimmedDiag}] ${colCauseText}`);
        }
        if (colActionText) {
          currentSteps.push(`[Diagnose ${trimmedDiag}] ${colActionText}`);
        }
      } else if (currentCode) {
        // Continuation line for the current error code or current diagnostic option
        if (colCauseText) {
          if (!currentTitle) {
            currentTitle = colCauseText;
          }
          if (currentDiagnosticOptions.length > 0) {
            const lastOpt = currentDiagnosticOptions[currentDiagnosticOptions.length - 1];
            lastOpt.cause += (lastOpt.cause ? ' ' : '') + colCauseText;
          }
          currentCauses.push(colCauseText);
        }
        if (colActionText) {
          if (currentDiagnosticOptions.length > 0) {
            const lastOpt = currentDiagnosticOptions[currentDiagnosticOptions.length - 1];
            lastOpt.remedy += (lastOpt.remedy ? ' ' : '') + colActionText;
          }
          currentSteps.push(colActionText);
        }
      }
    }
  }

  // Finalize last row
  finalizeCodeEntry();

  // 5. If spatial 3-column table parser didn't find codes (e.g. text wasn't column-aligned),
  // fall back to deep textual parsing of the extracted fullText
  if (allExtractedCodes.length === 0) {
    const textFallbackCodes = parseErrorCodesFromText(fullText, file.name);
    return {
      text: fullText,
      pageCount,
      extractedCodes: textFallbackCodes,
    };
  }

  return {
    text: fullText,
    pageCount,
    extractedCodes: allExtractedCodes,
  };
}

/**
 * Intelligent parser for text (pasted tables, copy-pasted blocks, tab-separated text)
 */
export function parseErrorCodesFromText(
  rawText: string,
  sourceDocumentName: string = 'Benutzer-Dokument'
): ErrorCodeEntry[] {
  const extracted: ErrorCodeEntry[] = [];
  const lines = rawText.split('\n');

  // Match typical Weishaupt error patterns: 03h, Abh, 02h, F21, F64, Loc.c 02, Blinkcode 3x, etc.
  const codeRegex = /\b(F[0-9]{1,3}|W[0-9]{1,2}|Loc\.?\s*c?\s*[0-9A-Z]+|[0-9A-Za-z]{2,4}h|Abh|OFF|Blinkcode\s*\d+x)\b/i;

  let currentEntry: Partial<ErrorCodeEntry> | null = null;
  let currentDiagCodes: string[] = [];
  let currentDiagnosticOptions: DiagnosticOption[] = [];
  let currentCauses: string[] = [];
  let currentSteps: string[] = [];

  const finalizeCurrent = () => {
    if (currentEntry && currentEntry.code) {
      const normalizedCode = normalizeErrorCode(currentEntry.code);
      const normKey = getNormalizedSearchKey(normalizedCode);
      const id = `custom_${normKey.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

      let category = 'w-fm-25';
      let systemName = 'W-FM 25';

      const hasDiag = currentDiagCodes.length > 0 || currentDiagnosticOptions.length > 0;
      const isWfm50Doc = /50|100|200/i.test(sourceDocumentName) || hasDiag;

      if (isWfm50Doc) {
        category = 'w-fm-50-200';
        systemName = 'W-FM 50';
      } else if (normalizedCode.endsWith('h') || normalizedCode.toUpperCase() === 'ABH') {
        category = 'w-fm-25';
        systemName = 'W-FM 25';
      } else if (normalizedCode.startsWith('W') || /WTC|Brennwert|SCOT/i.test(currentEntry.title || '')) {
        category = 'wtc';
        systemName = 'WTC Brennwert';
      } else if (/blink/i.test(normalizedCode)) {
        category = 'blinkcode';
        systemName = 'Blinkcode';
      } else if (/loc/i.test(normalizedCode) || /w-fm\s*(50|100|200)/i.test(currentEntry.title || '')) {
        category = 'w-fm-50-200';
        systemName = 'W-FM 50/100/200';
      }

      const joinedDiag = currentDiagCodes.length > 0
        ? Array.from(new Set(currentDiagCodes.map((d) => d.trim()).filter(Boolean))).join(', ')
        : undefined;

      // Clean causes and steps
      const causes = currentCauses
        .map((c) => c.replace(/^[•\-\*]\s*/, '').trim())
        .filter((c) => c.length > 0);

      const diagnosticSteps = currentSteps
        .map((s) => s.replace(/^[0-9]+[\.\)]\s*/, '').replace(/^[•\-\*]\s*/, '').trim())
        .filter((s) => s.length > 0)
        .map((step, idx) => ({
          step: idx + 1,
          instruction: step,
        }));

      // Deduplicate within pasted batch
      const existing = extracted.find((c) => getNormalizedSearchKey(c.code) === normKey);
      if (existing) {
        for (const c of causes) {
          if (!existing.causes.includes(c)) existing.causes.push(c);
        }
        for (const s of diagnosticSteps) {
          if (!existing.diagnosticSteps.some((ds) => ds.instruction === s.instruction)) {
            existing.diagnosticSteps.push({
              step: existing.diagnosticSteps.length + 1,
              instruction: s.instruction,
            });
          }
        }
        if (currentDiagnosticOptions.length > 0) {
          existing.diagnosticOptions = existing.diagnosticOptions || [];
          for (const opt of currentDiagnosticOptions) {
            if (!existing.diagnosticOptions.some((o) => o.code === opt.code)) {
              existing.diagnosticOptions.push(opt);
            }
          }
        }
        if (joinedDiag) {
          existing.diagnoseCode = existing.diagnoseCode
            ? `${existing.diagnoseCode}, ${joinedDiag}`
            : joinedDiag;
        }
      } else {
        extracted.push({
          id,
          code: normalizedCode,
          subCode: normKey,
          diagnoseCode: joinedDiag,
          diagnosticOptions: currentDiagnosticOptions.length > 0 ? currentDiagnosticOptions : undefined,
          system: systemName,
          systemCategory: category,
          title: currentEntry.title || `Fehlercode ${normalizedCode}`,
          severity: normalizedCode.startsWith('W') && !normalizedCode.endsWith('h') ? 'warnung' : 'kritisch',
          burnerTypes: ['Weishaupt Brenner'],
          fuel: 'Öl/Gas',
          description: currentEntry.description || `Aus ${sourceDocumentName} importierter Fehlercode.`,
          causes: causes.length > 0 ? causes : ['Ursache laut technischer Dokumentation prüfen.'],
          diagnosticSteps: diagnosticSteps.length > 0 ? diagnosticSteps : [{ step: 1, instruction: 'Prüfung laut Dokumentation' }],
          resetProcedure: currentEntry.resetProcedure || 'Entstörtaste ca. 1 Sekunde drücken.',
          isCustom: true,
          sourceDocument: sourceDocumentName,
        });
      }
    }

    currentEntry = null;
    currentDiagCodes = [];
    currentDiagnosticOptions = [];
    currentCauses = [];
    currentSteps = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Skip table header lines: "Fehlercode | Diagnosecode | Ursache | Behebung" or "Fehlercode, Diagnosecode Ursache Behebung"
    const lowerLine = line.toLowerCase();
    if (
      (lowerLine.includes('fehlercode') || lowerLine.includes('störcode') || (lowerLine.includes('code') && !lowerLine.includes('diagnosecode'))) &&
      (lowerLine.includes('ursache') || lowerLine.includes('behebung') || lowerLine.includes('diagnose'))
    ) {
      continue;
    }

    // Check if line is a tab-separated, pipe-separated, or multi-space separated table row
    const tabCols = line.split('\t').map((c) => c.trim()).filter(Boolean);
    const pipeCols = line.split('|').map((c) => c.trim()).filter(Boolean);
    const multiSpaceCols = line.split(/\s{2,}/).map((c) => c.trim()).filter(Boolean);

    const cols = tabCols.length >= 2 ? tabCols : pipeCols.length >= 2 ? pipeCols : multiSpaceCols.length >= 2 ? multiSpaceCols : null;

    if (cols) {
      if (cols.length >= 4) {
        // 4-column row: Fehlercode | Diagnosecode | Ursache | Behebung (W-FM 50)
        const [c0, c1, c2, ...rest] = cols;
        const c3 = rest.join(' ');
        const isCode0 = isLikelyErrorCode(c0);
        const isDiag1 = isLikelyDiagnoseCode(c1);

        if (isCode0) {
          finalizeCurrent();
          currentEntry = {
            code: c0,
            title: c2 || `Störung ${c0}`,
            description: `Code: ${c0}${c1 ? ` (Diagnose ${c1})` : ''} - ${c2}`,
          };
          if (c1) {
            currentDiagCodes.push(c1);
            currentDiagnosticOptions.push({
              code: c1,
              cause: c2 || '',
              remedy: c3 || '',
            });
          }
          if (c2) currentCauses.push(c1 ? `[Diagnose ${c1}] ${c2}` : c2);
          if (c3) currentSteps.push(c1 ? `[Diagnose ${c1}] ${c3}` : c3);
          continue;
        } else if (currentEntry && isDiag1) {
          // Continued diagnostic option under the same error code
          currentDiagCodes.push(c1);
          currentDiagnosticOptions.push({
            code: c1,
            cause: c2 || '',
            remedy: c3 || '',
          });
          if (c2) currentCauses.push(`[Diagnose ${c1}] ${c2}`);
          if (c3) currentSteps.push(`[Diagnose ${c1}] ${c3}`);
          continue;
        }
      } else if (cols.length === 3 && currentEntry && isLikelyDiagnoseCode(cols[0])) {
        // 3-column sub-row for an active error code: Diagnosecode | Ursache | Behebung
        const [diag, cause, action] = cols;
        currentDiagCodes.push(diag);
        currentDiagnosticOptions.push({
          code: diag,
          cause: cause || '',
          remedy: action || '',
        });
        if (cause) currentCauses.push(`[Diagnose ${diag}] ${cause}`);
        if (action) currentSteps.push(`[Diagnose ${diag}] ${action}`);
        continue;
      } else if (cols.length >= 2) {
        // 2 or 3-column standard row: Code | Ursache | Behebung
        const firstCol = cols[0];
        const match = isLikelyErrorCode(firstCol) ? [firstCol, firstCol] : firstCol.match(codeRegex);
        if (match) {
          finalizeCurrent();
          const code = match[1];
          const cause = cols[1] || '';
          const action = cols.slice(2).join(' ') || '';

          currentEntry = {
            code,
            title: cause,
            description: `Code: ${code} - ${cause}`,
          };
          if (cause) currentCauses.push(cause);
          if (action) currentSteps.push(action);
          continue;
        }
      }
    }

    // Check if line matches an isolated error code where PDF copied cell-by-cell
    const isSingleCode = isLikelyErrorCode(line);
    if (isSingleCode && i + 1 < lines.length) {
      const next1 = lines[i + 1].trim();
      const next2 = i + 2 < lines.length ? lines[i + 2].trim() : '';
      const next3 = i + 3 < lines.length ? lines[i + 3].trim() : '';

      // CASE A: W-FM 50 4-cell sequential dump: Code (e.g. F21) -> Diagnose (e.g. 01) -> Ursache -> Behebung
      if (isLikelyDiagnoseCode(next1) && next2.length > 0 && !isLikelyErrorCode(next2)) {
        finalizeCurrent();
        const code = line;
        const diag = next1;
        const cause = next2;
        let action = '';

        i += 2; // consumed next1 and next2

        if (next3 && !isLikelyErrorCode(next3) && !isLikelyDiagnoseCode(next3)) {
          action = next3;
          i++; // consumed next3
        }

        currentEntry = {
          code,
          title: cause,
          description: `Code: ${code} (Diagnose ${diag}) - ${cause}`,
        };
        currentDiagCodes.push(diag);
        currentDiagnosticOptions.push({
          code: diag,
          cause,
          remedy: action,
        });
        currentCauses.push(`[Diagnose ${diag}] ${cause}`);
        if (action) currentSteps.push(`[Diagnose ${diag}] ${action}`);
        continue;
      }

      // CASE B: Standard 3-cell sequential dump: Code (e.g. 03h or Abh) -> Ursache -> Behebung
      const nextIsCode = isLikelyErrorCode(next1);
      if (!nextIsCode && next1.length > 0) {
        finalizeCurrent();
        const code = line;
        const cause = next1;
        let action = '';

        i++; // consumed next1

        if (next2 && !isLikelyErrorCode(next2) && !isLikelyDiagnoseCode(next2)) {
          action = next2;
          i++; // consumed next2
        }

        currentEntry = {
          code,
          title: cause,
          description: `Code: ${code} - ${cause}`,
        };
        if (cause) currentCauses.push(cause);
        if (action) currentSteps.push(action);
        continue;
      }
    }

    // CASE C: W-FM 50 continued sequential row: currentEntry is active, and line is a new Diagnosecode (e.g. 02 -> Ursache -> Behebung)
    if (currentEntry && isLikelyDiagnoseCode(line) && i + 1 < lines.length) {
      const next1 = lines[i + 1].trim();
      const next2 = i + 2 < lines.length ? lines[i + 2].trim() : '';

      if (next1.length > 0 && !isLikelyErrorCode(next1) && !isLikelyDiagnoseCode(next1)) {
        const diag = line;
        const cause = next1;
        let action = '';

        i++; // consumed next1

        if (next2 && !isLikelyErrorCode(next2) && !isLikelyDiagnoseCode(next2)) {
          action = next2;
          i++; // consumed next2
        }

        currentDiagCodes.push(diag);
        currentDiagnosticOptions.push({
          code: diag,
          cause,
          remedy: action,
        });
        currentCauses.push(`[Diagnose ${diag}] ${cause}`);
        if (action) currentSteps.push(`[Diagnose ${diag}] ${action}`);
        continue;
      }
    }

    // Check line for inline code header (e.g. "F21 Diagnose 01: Flammenausfall..." or "03h Ölvorwärmer...")
    const match = line.match(codeRegex);
    if (match && (line.length < 90 || line.includes(':') || line.includes(' - ') || line.includes(' – '))) {
      finalizeCurrent();

      const matchedCode = match[1];
      let titlePart = line.replace(match[0], '').replace(/^[\s:\-–—\t]+/, '').trim();
      if (!titlePart && i + 1 < lines.length) {
        const nextLine = lines[i + 1].trim();
        if (!isLikelyErrorCode(nextLine) && nextLine.length < 100) {
          titlePart = nextLine;
          i++;
        }
      }

      currentEntry = {
        code: matchedCode,
        title: titlePart || `Störung ${matchedCode}`,
        description: line,
      };
      continue;
    }

    if (currentEntry) {
      const lower = line.toLowerCase();
      if (lower.startsWith('ursache') || lower.startsWith('grund')) {
        const causeClean = line.replace(/^(ursache|ursachen|grund)[\s:\-–—]+/i, '').trim();
        if (causeClean) currentCauses.push(causeClean);
      } else if (
        lower.startsWith('behebung') ||
        lower.startsWith('prüfung') ||
        lower.startsWith('maßnahme') ||
        lower.startsWith('abhilfe') ||
        lower.startsWith('beseitigung')
      ) {
        const stepClean = line.replace(/^(behebung|abhilfe|prüfung|maßnahmen|beseitigung)[\s:\-–—]+/i, '').trim();
        if (stepClean) currentSteps.push(stepClean);
      } else if (line.startsWith('-') || line.startsWith('•') || line.startsWith('*')) {
        const bulletText = line.substring(1).trim();
        if (currentCauses.length === 0 || currentSteps.length > 0) {
          currentCauses.push(bulletText);
        } else {
          currentSteps.push(bulletText);
        }
      } else if (/^[0-9]+[\.\)]\s*/.test(line)) {
        currentSteps.push(line);
      } else if (line.length < 160) {
        if (currentCauses.length < 4) {
          currentCauses.push(line);
        } else {
          currentSteps.push(line);
        }
      }
    }
  }

  finalizeCurrent();

  // If still no structured entries were found, scan text globally for codes
  if (extracted.length === 0) {
    const globalMatches = Array.from(new Set(rawText.match(/\b(F[0-9]{1,3}|W[0-9]{1,2}|[0-9A-Za-z]{2,4}h|Abh)\b/gi) || []));
    for (const code of globalMatches.slice(0, 50)) {
      if (!isLikelyErrorCode(code)) continue;
      const codeUpper = code.toUpperCase();
      const sub = code.replace(/[^0-9]/g, '') || codeUpper;
      extracted.push({
        id: `custom_${codeUpper}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        code: codeUpper,
        subCode: sub,
        system: 'W-FM 25',
        systemCategory: 'w-fm-25',
        title: `Weishaupt Störung ${codeUpper}`,
        severity: codeUpper.startsWith('W') && !codeUpper.endsWith('H') ? 'warnung' : 'kritisch',
        burnerTypes: ['Weishaupt Brenner'],
        fuel: 'Öl/Gas',
        description: `Aus ${sourceDocumentName} erkannter Störcode.`,
        causes: ['Ursache laut Dokumentation im Weishaupt-Handbuch prüfen.'],
        diagnosticSteps: [
          { step: 1, instruction: 'Fehlercode mit Tabelle im Handbuch abgleichen.' },
          { step: 2, instruction: 'Sicht- und Funktionsprüfung der betroffenen Komponente durchführen.' }
        ],
        resetProcedure: 'Entstörtaste am Feuerungsmanager ca. 1 Sekunde drücken.',
        isCustom: true,
        sourceDocument: sourceDocumentName,
      });
    }
  }

  return extracted;
}
