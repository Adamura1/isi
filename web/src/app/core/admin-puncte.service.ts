/**
 * Operatiile administratorului asupra colectiei `puncte` (F16, T26).
 *
 * Scrierile merg direct in Firestore, fara Cloud Function: regulile permit rolului `admin`
 * sa creeze puncte (cu `stare = necunoscut`, `scor_incredere = 0`), sa modifice doar
 * campurile din `CampuriAdministrabile` si sa stearga. `stare` si `scor_incredere` nu pot fi
 * scrise de client - le calculeaza Cloud Function-ul pe baza rapoartelor.
 */
import { Injectable, signal } from '@angular/core';
import {
  collection,
  deleteDoc,
  doc,
  GeoPoint,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import { mapeazaPunct } from './puncte.service';
import { construiesteId, type CampuriAdministrabile } from './punct-form';
import type { Punct } from './models';

@Injectable({ providedIn: 'root' })
export class AdminPuncteService {
  /** TOATE punctele, inclusiv cele dezactivate (harta le arata doar pe cele active). */
  readonly toate = signal<Punct[]>([]);
  readonly seIncarca = signal(false);
  readonly eroare = signal<string | null>(null);

  private unsubscribe: Unsubscribe | null = null;

  porneste(): void {
    if (this.unsubscribe) return;
    this.seIncarca.set(true);
    this.unsubscribe = onSnapshot(
      collection(db(), 'puncte'),
      (snap) => {
        this.toate.set(snap.docs.map((d) => mapeazaPunct(d.id, d.data())));
        this.seIncarca.set(false);
        this.eroare.set(null);
      },
      (e) => {
        this.seIncarca.set(false);
        this.eroare.set(e.message);
      },
    );
  }

  opreste(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  /** Creeaza un punct nou; intoarce ID-ul. Refuza suprascrierea unui punct existent. */
  async creeaza(c: CampuriAdministrabile): Promise<string> {
    const id = construiesteId(c.nume_locatie, c.adresa);
    const ref = doc(db(), 'puncte', id);
    if ((await getDoc(ref)).exists()) {
      throw new Error('Există deja un punct cu același nume și aceeași adresă.');
    }
    await setDoc(ref, {
      nume_locatie: c.nume_locatie,
      adresa: c.adresa,
      sector: c.sector,
      geo: new GeoPoint(c.lat, c.lon),
      materiale: c.materiale,
      program: c.program,
      stare: 'necunoscut',
      scor_incredere: 0,
      actualizat_la: serverTimestamp(),
      activ: c.activ,
    });
    return id;
  }

  async actualizeaza(id: string, c: CampuriAdministrabile): Promise<void> {
    await updateDoc(doc(db(), 'puncte', id), {
      nume_locatie: c.nume_locatie,
      adresa: c.adresa,
      sector: c.sector,
      geo: new GeoPoint(c.lat, c.lon),
      materiale: c.materiale,
      program: c.program,
      activ: c.activ,
    });
  }

  async seteazaActiv(id: string, activ: boolean): Promise<void> {
    await updateDoc(doc(db(), 'puncte', id), { activ });
  }

  async sterge(id: string): Promise<void> {
    await deleteDoc(doc(db(), 'puncte', id));
  }
}
