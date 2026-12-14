/**
 * Modelul de date, varianta pentru Node.js (Cloud Functions).
 *
 * Oglindeste `web/src/app/core/models.ts`. Sunt doua pachete npm separate, asa ca
 * tipurile sunt duplicate intentionat. Daca modificati ceva aici, modificati si acolo.
 */
import type { Timestamp, GeoPoint } from 'firebase-admin/firestore';

export type Stare = 'functional' | 'plin' | 'defect' | 'coada' | 'necunoscut';
export type StareRaportata = Exclude<Stare, 'necunoscut'>;
export type Material = 'PET' | 'aluminiu' | 'sticla';
export type Rol = 'utilizator' | 'admin';

export const STARI_RAPORTABILE: StareRaportata[] = [
  'functional',
  'plin',
  'defect',
  'coada',
];

export interface PunctDoc {
  nume_locatie: string;
  adresa: string;
  sector: number;
  geo: GeoPoint;
  materiale: Material[];
  program: string;
  stare: Stare;
  scor_incredere: number;
  actualizat_la: Timestamp;
  activ: boolean;
}

export interface RaportDoc {
  punct_id: string;
  uid: string;
  stare: StareRaportata;
  observatie: string | null;
  la_fata_locului: boolean;
  creat_la: Timestamp;
  expira_la: Timestamp;
  /** Pus de Cloud Function: autorul raportului are rolul `admin` (raportul suprascrie scorul). */
  de_la_admin?: boolean;
}

export interface UtilizatorDoc {
  email: string;
  nume_afisat: string;
  rol: Rol;
  nr_rapoarte: number;
  creat_la: Timestamp;
}
