/**
 * Modelul de date al aplicatiei ReturMap.
 *
 * Corespunde sectiunii 4.2 din documentatia initiala si diagramei
 * `diagrame/04_structura_date.puml`.
 *
 * NOTA: acelasi model exista si in `functions/src/models.ts`. Sunt doua pachete npm
 * separate (browser vs. Node), asa ca tipurile sunt duplicate intentionat.
 * Daca modificati ceva aici, modificati si acolo.
 */

/** Starile posibile ale unui punct de returnare. */
export type Stare = 'functional' | 'plin' | 'defect' | 'coada' | 'necunoscut';

/** Starile pe care le poate raporta un utilizator (fara `necunoscut`). */
export type StareRaportata = Exclude<Stare, 'necunoscut'>;

export type Material = 'PET' | 'aluminiu' | 'sticla';

export type Rol = 'utilizator' | 'admin';

/** Document din colectia `puncte/{punctId}`. */
export interface Punct {
  id: string;
  nume_locatie: string;
  adresa: string;
  sector: number;
  /** In Firestore este un GeoPoint; in aplicatie il folosim ca pereche de numere. */
  lat: number;
  lon: number;
  materiale: Material[];
  program: string;
  stare: Stare;
  scor_incredere: number;
  actualizat_la: Date | null;
  activ: boolean;
}

/** Document din colectia `rapoarte/{raportId}`. */
export interface Raport {
  id: string;
  punct_id: string;
  uid: string;
  stare: StareRaportata;
  observatie: string | null;
  la_fata_locului: boolean;
  creat_la: Date | null;
  expira_la: Date | null;
  /** Pus de server: autorul este administrator, deci raportul suprascrie scorul. */
  de_la_admin?: boolean;
}

/** Document din colectia `utilizatori/{uid}`. */
export interface Utilizator {
  uid: string;
  email: string;
  nume_afisat: string;
  rol: Rol;
  nr_rapoarte: number;
  creat_la: Date | null;
}

/** Rezultatul cautarii celui mai apropiat automat functional (UC5). */
export interface RezultatRutare {
  punct: Punct;
  distantaM: number;
  durataMin: number;
  /** Geometria traseului, ca lista de coordonate [lon, lat]. */
  traseu: number[][];
}
