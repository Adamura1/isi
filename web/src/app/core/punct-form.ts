/**
 * Formularul unui punct (F16, T26): validare si conversie in document Firestore.
 *
 * Functii pure, fara Firebase, ca sa poata fi testate separat. Regulile Firestore
 * raman autoritatea: validarea de aici doar evita un drum degeaba pana la server.
 */
import { inBucuresti } from './geo';
import type { Material } from './models';

export const MATERIALE: Material[] = ['PET', 'aluminiu', 'sticla'];

export const LUNGIME_NUME = 120;
export const LUNGIME_ADRESA = 200;
export const LUNGIME_PROGRAM = 100;

export interface PunctFormular {
  nume_locatie: string;
  adresa: string;
  sector: number | null;
  lat: number | null;
  lon: number | null;
  materiale: Material[];
  program: string;
  activ: boolean;
}

export function formularGol(): PunctFormular {
  return {
    nume_locatie: '',
    adresa: '',
    sector: null,
    lat: null,
    lon: null,
    materiale: ['PET', 'aluminiu', 'sticla'],
    program: '',
    activ: true,
  };
}

/** Intoarce lista de erori; lista goala inseamna formular valid. */
export function valideaza(f: PunctFormular): string[] {
  const erori: string[] = [];

  const nume = f.nume_locatie.trim();
  if (!nume) erori.push('Numele este obligatoriu.');
  else if (nume.length > LUNGIME_NUME)
    erori.push(`Numele poate avea cel mult ${LUNGIME_NUME} de caractere.`);

  const adresa = f.adresa.trim();
  if (!adresa) erori.push('Adresa este obligatorie.');
  else if (adresa.length > LUNGIME_ADRESA)
    erori.push(`Adresa poate avea cel mult ${LUNGIME_ADRESA} de caractere.`);

  if (f.sector === null || !Number.isInteger(f.sector) || f.sector < 1 || f.sector > 6) {
    erori.push('Sectorul trebuie să fie un număr între 1 și 6.');
  }

  if (f.lat === null || f.lon === null || Number.isNaN(f.lat) || Number.isNaN(f.lon)) {
    erori.push('Coordonatele sunt obligatorii (latitudine și longitudine).');
  } else if (!inBucuresti({ lat: f.lat, lon: f.lon })) {
    erori.push('Coordonatele sunt în afara Bucureștiului.');
  }

  if (f.materiale.length === 0) erori.push('Alege cel puțin un material.');
  if (f.program.trim().length > LUNGIME_PROGRAM)
    erori.push(`Programul poate avea cel mult ${LUNGIME_PROGRAM} de caractere.`);

  return erori;
}

/** Acelasi algoritm ca `construiesteId` din `scripts/seed-firestore.mjs`. */
export function construiesteId(nume: string, adresa: string): string {
  return `${nume} ${adresa}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Campurile pe care regulile Firestore permit administratorului sa le modifice. */
export interface CampuriAdministrabile {
  nume_locatie: string;
  adresa: string;
  sector: number;
  lat: number;
  lon: number;
  materiale: Material[];
  program: string;
  activ: boolean;
}

/** Normalizeaza un formular VALID (apelati intai `valideaza`). */
export function normalizeaza(f: PunctFormular): CampuriAdministrabile {
  return {
    nume_locatie: f.nume_locatie.trim(),
    adresa: f.adresa.trim(),
    sector: f.sector as number,
    lat: f.lat as number,
    lon: f.lon as number,
    materiale: MATERIALE.filter((m) => f.materiale.includes(m)),
    program: f.program.trim(),
    activ: f.activ,
  };
}
