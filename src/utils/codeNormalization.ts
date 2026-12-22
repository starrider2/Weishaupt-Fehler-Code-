/**
 * Normalization utilities for Weishaupt error codes.
 * Ensures that codes like '03h', 'F03h', 'Abh', 'F28' are standardized
 * and indexed so that searches and imports treat '03h' and 'F03h' as identical.
 */

/**
 * Normalizes an error code to its canonical display form.
 * - Strips leading 'F' prefix from W-FM 25 hex codes: 'F03h' -> '03h', 'FAbh' -> 'Abh'
 * - Standardizes casing for hex codes: '03H' -> '03h', 'ABH' -> 'Abh'
 * - Standardizes F-codes: 'f28' -> 'F28', 'F-28' -> 'F28'
 * - Standardizes W-codes: 'w12' -> 'W12'
 */
export function normalizeErrorCode(raw: string): string {
  if (!raw) return '';
  let str = raw.trim().replace(/^[\s:\-_]+/, '');

  // 1. If starts with 'F' or 'f' followed by hex+h or Abh (e.g. F03h, F-03h, FAbh, F02h) -> strip F prefix
  const fHexMatch = str.match(/^f[\s\-_]*([0-9a-f]{1,3}h|abh)$/i);
  if (fHexMatch) {
    str = fHexMatch[1];
  }

  // 2. Format standard Hex+h (e.g. 03H -> 03h, ABH -> Abh, 0fh -> 0Fh, etc.)
  const hexMatch = str.match(/^([0-9a-f]+)h$/i);
  if (hexMatch) {
    const body = hexMatch[1];
    if (/^[0-9]+$/.test(body)) {
      return body.padStart(2, '0') + 'h';
    }
    if (/^ab$/i.test(body)) {
      return 'Abh';
    }
    return body.toUpperCase() + 'h';
  }

  // 3. Status abbreviation Abh
  if (/^abh$/i.test(str)) {
    return 'Abh';
  }

  // 4. Classical F-Codes (e.g. f28 -> F28, F-28 -> F28)
  const fCodeMatch = str.match(/^f[\s\-_]*([0-9]{1,3})$/i);
  if (fCodeMatch) {
    return 'F' + fCodeMatch[1];
  }

  // 5. W-Codes for Brennwert (w12 -> W12)
  const wCodeMatch = str.match(/^w[\s\-_]*([0-9]{1,2})$/i);
  if (wCodeMatch) {
    return 'W' + wCodeMatch[1];
  }

  // 6. Blink codes (e.g. 2x, Blinkcode 2x)
  const blinkMatch = str.match(/^(?:blinkcode\s*)?([0-9]{1,2})\s*x?(?:\s*blinken?)?$/i);
  if (blinkMatch && (str.toLowerCase().includes('blink') || str.toLowerCase().includes('x'))) {
    return `Blinkcode ${blinkMatch[1]}x`;
  }

  // 7. Loc.c codes
  const locMatch = str.match(/^loc\.?\s*c?\s*([0-9a-z]+)$/i);
  if (locMatch) {
    return `Loc.c ${locMatch[1].toUpperCase()}`;
  }

  return str.toUpperCase();
}

/**
 * Returns a normalized search & index key for matching.
 * Leading 'f' is stripped when followed by numbers or hex codes,
 * so 'F03h' and '03h' produce the exact same key '03h'.
 * 'F28' and '28' produce '28'.
 */
export function getNormalizedSearchKey(raw: string): string {
  if (!raw) return '';
  let s = raw.toLowerCase().trim();
  // Remove spaces and punctuation
  s = s.replace(/[^a-z0-9]/g, '');

  // Strip leading 'f' if followed by digits or hex+h or 'abh'
  // e.g. f03h -> 03h, f28 -> 28, fabh -> abh, f02 -> 02
  const match = s.match(/^f([0-9a-f]{1,3}h|[0-9]{1,3}|abh)$/);
  if (match) {
    s = match[1];
  }

  return s;
}

/**
 * Checks if two codes or a search query and a code represent the exact same error.
 * Treats '03h' and 'F03h' as identical.
 * Also matches base digits, e.g. searching '03' matches '03h' and 'F03h'.
 * Also supports matching Diagnosecodes (e.g. W-FM 50 diagnostic codes '01', '02', 'd01').
 */
export function matchesNormalizedCode(
  searchQuery: string,
  targetCode: string,
  targetSubCode?: string,
  diagnoseCode?: string,
  diagnosticOptions?: { code: string; cause?: string; remedy?: string }[]
): boolean {
  if (!searchQuery.trim()) return true;

  const rawQ = searchQuery.toLowerCase().trim();
  const cleanQ = rawQ.replace(/[^a-z0-9]/g, '');
  const normQ = getNormalizedSearchKey(rawQ);

  const rawCode = targetCode.toLowerCase().trim();
  const cleanCode = rawCode.replace(/[^a-z0-9]/g, '');
  const normCode = getNormalizedSearchKey(rawCode);

  const cleanSub = (targetSubCode || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const normSub = getNormalizedSearchKey(targetSubCode || '');

  // 1. Direct or substring matches on raw code
  if (rawCode.includes(rawQ) || cleanCode.includes(cleanQ)) return true;

  // 2. Exact match on normalized keys ('03h' === '03h', '28' === '28', 'abh' === 'abh')
  if (normQ && (normQ === normCode || normQ === normSub)) return true;

  // 3. Substring match on normalized keys
  if (normQ && (normCode.includes(normQ) || (normSub && normSub.includes(normQ)))) return true;
  if (normCode && normQ.includes(normCode)) return true;

  // 4. Hex without 'h' matching hex with 'h' (e.g. user types '03' or 'F03' -> matches '03h' and 'F03h')
  const qWithoutH = normQ.replace(/h$/, '');
  const codeWithoutH = normCode.replace(/h$/, '');
  if (qWithoutH && (qWithoutH === codeWithoutH || codeWithoutH.includes(qWithoutH))) return true;

  // 5. Leading zero tolerance: '3' matches '03' / '03h'
  const qNum = parseInt(qWithoutH, 10);
  const codeNum = parseInt(codeWithoutH, 10);
  if (!isNaN(qNum) && !isNaN(codeNum) && qNum === codeNum) return true;

  // 6. Diagnosecode matching (W-FM 50 multiple possibilities e.g. "01", "02", "d01", "Diagnose 02")
  if (diagnoseCode) {
    const rawDiag = diagnoseCode.toLowerCase();
    const cleanDiag = rawDiag.replace(/[^a-z0-9]/g, '');
    if (rawDiag.includes(rawQ) || (cleanQ.length >= 2 && cleanDiag.includes(cleanQ))) return true;

    // e.g. user searches "01" or "1" and diagnoseCode has "01" or "01, 02"
    const diagTokens = diagnoseCode.split(/[,;\s/]+/).map((t) => t.trim().toLowerCase());
    for (const dt of diagTokens) {
      if (dt === rawQ || dt === cleanQ) return true;
      const dtNum = parseInt(dt, 10);
      if (!isNaN(qNum) && !isNaN(dtNum) && qNum === dtNum) return true;
    }
  }

  // 7. Check specific options in diagnosticOptions
  if (diagnosticOptions && diagnosticOptions.length > 0) {
    for (const opt of diagnosticOptions) {
      const optCode = (opt.code || '').toLowerCase().trim();
      const optClean = optCode.replace(/[^a-z0-9]/g, '');
      if (optCode === rawQ || optClean === cleanQ) return true;
      const optNum = parseInt(optCode, 10);
      if (!isNaN(qNum) && !isNaN(optNum) && qNum === optNum) return true;
    }
  }

  return false;
}

