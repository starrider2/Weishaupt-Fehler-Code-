export type BurnerCategory = string;

export interface CustomCategoryItem {
  id: string;
  label: string;
}

export interface DiagnosticStep {
  step: number;
  instruction: string;
  expectedValue?: string;
  toolNeeded?: string;
}

export interface DiagnosticOption {
  code: string;       // e.g. "01", "02", "03", "01, 02"
  cause: string;      // specific cause for this diagnosecode
  remedy: string;     // specific remedy / elimination steps
}

export interface ErrorCodeEntry {
  id: string;
  code: string;
  subCode?: string;
  diagnoseCode?: string;                  // e.g. "01", "02", "01, 02, 03"
  diagnosticOptions?: DiagnosticOption[]; // For W-FM 50 tables with multiple diagnostic codes per error
  system: string;
  systemCategory: string;
  title: string;
  severity: 'kritisch' | 'warnung' | 'info';
  burnerTypes: string[]; // e.g. ['WL5', 'WL10', 'WL20', 'WG10', 'WG20', 'purflam']
  fuel: 'Öl' | 'Gas' | 'Öl/Gas' | 'Brennwert' | string;
  description: string;
  causes: string[];
  diagnosticSteps: DiagnosticStep[];
  measurements?: {
    parameter: string;
    expected: string;
    unit: string;
    note?: string;
  }[];
  resetProcedure: string;
  spareParts?: string[];
  blinkCount?: number;
  isCustom?: boolean;
  sourceDocument?: string;
}

export interface BurnerMeasurementReference {
  category: 'Ölbrenner' | 'Gasbrenner' | 'Allgemein & Entstörtaste';
  title: string;
  items: {
    label: string;
    targetValue: string;
    tolerance?: string;
    description: string;
    warning?: string;
  }[];
}

export interface SavedPlantNote {
  id: string;
  customerOrPlant: string;
  date: string;
  burnerModel: string;
  errorCode: string;
  notes: string;
  resolved: boolean;
}
