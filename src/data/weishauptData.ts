import type { ErrorCodeEntry, BurnerMeasurementReference } from '../types/index.ts';

// Vorhandene Störcodes wurden auf Wunsch des Nutzers geleert.
// Die Fehlercodes können nun per PDF-Upload oder manuell aus den Anleitungen eingepflegt werden.
export const WEISHAUPT_ERROR_CODES: ErrorCodeEntry[] = [];

export const WEISHAUPT_MEASUREMENTS: BurnerMeasurementReference[] = [
  {
    category: 'Ölbrenner',
    title: 'Richtwerte Weishaupt Ölbrenner (WL5, WL10, WL20, purflam)',
    items: [
      {
        label: 'Ölpumpendruck',
        targetValue: '10,0 – 14,0 bar',
        tolerance: '± 0,5 bar',
        description: 'Werkseinstellung meist 12 bar (purflam bis 14 bar). Druck an Einstellschraube der Pumpe mit Manometer justieren.',
        warning: 'Niemals ohne Manometer verstellen!'
      },
      {
        label: 'Saugvakuum Ölpumpe',
        targetValue: '< -0,35 bar (ideal -0,15 bis -0,25 bar)',
        description: 'Vakuum an der Saugseite der Pumpe messen. Werte über -0,35 bar führen zum Ausgasen des Heizöls und Flammenabriss.',
        warning: 'Bei > -0,4 bar: Filter verstopft oder Saugleitung zu lang/eng.'
      },
      {
        label: 'CO2-Gehalt im Abgas',
        targetValue: '12,5 – 13,5 %',
        tolerance: '12,0 – 13,8 %',
        description: 'Einstellen über Luftklappe und Stauscheibenabstand. Höhere CO2-Werte bedeuten besseren Wirkungsgrad.',
        warning: 'CO2 > 13,8% birgt Rußbildungsgefahr bei Kaltstart.'
      },
      {
        label: 'O2-Restsauerstoff',
        targetValue: '3,0 – 4,5 %',
        description: 'Korrespondiert direkt mit dem CO2-Wert.',
        warning: 'O2 unter 2,5% führt zu CO-Spitzen.'
      },
      {
        label: 'Rußzahl nach Bacharach',
        targetValue: '0 (absolut rußfrei)',
        description: 'Weishaupt Brenner müssen zwingend auf Rußzahl 0 eingestellt werden.',
        warning: 'Rußzahl >= 1 verschmutzt den Kessel in wenigen Wochen!'
      },
      {
        label: 'Kohlenmonoxid (CO)',
        targetValue: '< 30 ppm (unverdünnt)',
        description: 'Zeigt perfekte Verbrennung an.',
        warning: 'Werte > 100 ppm deuten auf Mischrohr- oder Flammenstörungen hin.'
      },
      {
        label: 'Zündelektrodenabstand',
        targetValue: '3,0 – 4,0 mm',
        description: 'Abstand zwischen den Elektrodenspitzen. Abstand zur Düsenmündung: 2,0–3,0 mm vor der Kante.',
        warning: 'Elektroden dürfen niemals den Ölstrahl berühren!'
      },
      {
        label: 'Flammenfühlersignal KLC',
        targetValue: '> 50 µA',
        description: 'Im Betrieb am W-FM Menü P9 oder mit µA-Messgerät messen.',
        warning: 'Unter 30 µA droht F21 Störung.'
      }
    ]
  },
  {
    category: 'Gasbrenner',
    title: 'Richtwerte Weishaupt Gasbrenner & WTC Brennwert (WG, WTC)',
    items: [
      {
        label: 'Gasfließdruck Erdgas H/E',
        targetValue: '17,0 – 25,0 mbar (Nenndruck 20 mbar)',
        description: 'Dynamischer Druck während voller Brennerleistung am Messstutzen des Gas-Multiblocks.',
        warning: 'Unter 17 mbar: Gasversorger informieren, Brenner verriegelt auf F50!'
      },
      {
        label: 'Gasfließdruck Flüssiggas (LPG)',
        targetValue: '37,0 – 50,0 mbar (Nenndruck 50 mbar)',
        description: 'Gemessen hinter dem Flüssiggas-Druckregler.',
        warning: 'Unter 35 mbar ist kein stabiler Betrieb möglich.'
      },
      {
        label: 'Ionisationsstrom (W-FM 05/10/20)',
        targetValue: 'min. 5 µA (typisch 10–25 µA)',
        description: 'Gleichstrom zwischen Ionisationselektrode und Brennermasse.',
        warning: 'Unter 4 µA erfolgt Störabschaltung.'
      },
      {
        label: 'Ionisationsstrom (W-FM 25 & WTC SCOT)',
        targetValue: 'min. 10 µA (typisch 15–30 µA)',
        description: 'Wird vom SCOT-System kontinuierlich zur O2-Regelung ausgewertet.',
        warning: 'Unter 8 µA löst WTC F61 / F67 aus.'
      },
      {
        label: 'CO2-Gehalt Erdgas',
        targetValue: '9,0 – 10,2 %',
        description: 'Erdgas H: 9,2–9,8 % Volllast, 8,8–9,2 % Kleinlast.',
        warning: 'Zu mager (< 8,5%) führt zu Zündschwierigkeiten.'
      },
      {
        label: 'CO2-Gehalt Flüssiggas',
        targetValue: '10,5 – 11,5 %',
        description: 'Propan / Butan Gemisch.',
        warning: 'Höherer Kohlenstoffanteil als Erdgas.'
      },
      {
        label: 'Ringspaltmessung LAS (Dichtheit)',
        targetValue: 'O2 > 20,6 % / CO2 < 0,2 %',
        description: 'Wichtig bei WTC: Prüft, ob Abgas in die Zuluft angesaugt wird.',
        warning: 'CO2 > 0,2% im Ringspalt bedeutet LAS undicht!'
      }
    ]
  },
  {
    category: 'Allgemein & Entstörtaste',
    title: 'Bedienung der Entstörtaste & Tastenkombinationen',
    items: [
      {
        label: 'Brenner entriegeln (Reset)',
        targetValue: '1 Sekunde drücken',
        description: 'Kurzer Druck auf die rote Entstörtaste entriegelt den W-FM bei Störung.',
        warning: 'Nicht öfter als 2x nacheinander entriegeln ohne Ursachenprüfung!'
      },
      {
        label: 'Blinkcode-Diagnose aktivieren',
        targetValue: '> 5 Sekunden gedrückt halten',
        description: 'Bei leuchtender Störtaste die Taste länger als 5 Sekunden drücken, bis sie anfängt im Fehlerrhythmus zu blinken.',
        warning: 'Blinkimpulse zählen und mit Tabelle abgleichen.'
      },
      {
        label: 'Fehlerspeicher löschen',
        targetValue: '> 10 Sekunden gedrückt halten',
        description: 'Löscht bei bestimmten W-FM Versionen den internen Historienspeicher.',
        warning: 'Vorher Fehlernummer notieren!'
      },
      {
        label: 'Menü-Zugriff W-FM 25',
        targetValue: 'G- und L/A-Tasten gleichzeitig',
        description: 'Gleichzeitiges Drücken öffnet das Parameter- und Einstellmenü für Fachhandwerker.',
        warning: 'Änderungen nur durch geschultes Fachpersonal.'
      }
    ]
  }
];
