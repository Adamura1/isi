/**
 * Sursa UNICA de adevar pentru codul de culori al starilor.
 *
 * Masura impotriva riscului R9 (stil de interfata inconsistent) din sectiunea 8.3:
 * acelasi fisier alimenteaza si rendererul ArcGIS, si CSS-ul, si legenda.
 * Nu scrieti culori de stare in alta parte.
 *
 * Culoarea este dublata de o forma, pentru utilizatorii cu deficiente de perceptie
 * a culorii (sectiunea 4.4).
 */
import type { Stare } from './models';

export interface DefinitieStare {
  stare: Stare;
  eticheta: string;
  /** Hex, folosit in CSS. */
  culoare: string;
  /** RGBA 0-255, formatul cerut de simbolurile ArcGIS. */
  culoareArcgis: [number, number, number, number];
  /** Forma simbolului pe harta - dubleaza informatia data de culoare. */
  forma: 'circle' | 'square' | 'diamond' | 'triangle' | 'x';
  descriere: string;
}

export const STARI: Record<Stare, DefinitieStare> = {
  functional: {
    stare: 'functional',
    eticheta: 'Functional',
    culoare: '#2e7d32',
    culoareArcgis: [46, 125, 50, 255],
    forma: 'circle',
    descriere: 'Automatul accepta ambalaje acum.',
  },
  coada: {
    stare: 'coada',
    eticheta: 'Coada mare',
    culoare: '#f9a825',
    culoareArcgis: [249, 168, 37, 255],
    forma: 'triangle',
    descriere: 'Functioneaza, dar se asteapta.',
  },
  plin: {
    stare: 'plin',
    eticheta: 'Plin',
    culoare: '#d32f2f',
    culoareArcgis: [211, 47, 47, 255],
    forma: 'square',
    descriere: 'Nu mai primeste ambalaje.',
  },
  defect: {
    stare: 'defect',
    eticheta: 'Defect',
    culoare: '#b71c1c',
    culoareArcgis: [183, 28, 28, 255],
    forma: 'x',
    descriere: 'Automatul nu functioneaza.',
  },
  necunoscut: {
    stare: 'necunoscut',
    eticheta: 'Necunoscut',
    culoare: '#9e9e9e',
    culoareArcgis: [158, 158, 158, 255],
    forma: 'diamond',
    descriere: 'Fara rapoarte recente.',
  },
};

/** Ordinea de afisare in legenda si in filtre. */
export const ORDINE_STARI: Stare[] = [
  'functional',
  'coada',
  'plin',
  'defect',
  'necunoscut',
];

/** Starile pe care le poate alege un utilizator cand raporteaza. */
export const STARI_RAPORTABILE = ORDINE_STARI.filter(
  (s) => s !== 'necunoscut',
);

export function definitie(stare: Stare): DefinitieStare {
  return STARI[stare] ?? STARI.necunoscut;
}
