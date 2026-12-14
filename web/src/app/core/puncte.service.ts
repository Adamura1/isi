/**
 * Accesul la colectia `puncte` din Firestore, cu abonament realtime.
 *
 * Acesta este mecanismul prin care starea de pe harta se schimba fara refresh (F15):
 * `onSnapshot` face push de la server catre client, nu facem polling.
 */
import { Injectable, signal, computed, inject, DestroyRef } from '@angular/core';
import {
  collection,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, firebaseConfigurat } from './firebase';
import type { Punct, Stare } from './models';

@Injectable({ providedIn: 'root' })
export class PuncteService {
  private readonly destroyRef = inject(DestroyRef);

  /** Toate punctele active, actualizate in timp real. */
  readonly puncte = signal<Punct[]>([]);
  readonly seIncarca = signal(false);
  readonly eroare = signal<string | null>(null);

  readonly numarPuncte = computed(() => this.puncte().length);
  readonly numarFunctionale = computed(
    () => this.puncte().filter((p) => p.stare === 'functional').length,
  );

  private unsubscribe: Unsubscribe | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.opresteAbonamentul());
  }

  /**
   * Porneste abonamentul realtime. Idempotent - al doilea apel nu creeaza
   * un al doilea listener.
   */
  porneste(): void {
    if (this.unsubscribe) return;

    if (!firebaseConfigurat()) {
      this.eroare.set(
        'Firebase nu este configurat. Copiati environment.example.ts in environment.ts si completati datele proiectului.',
      );
      return;
    }

    this.seIncarca.set(true);
    const q = query(collection(db(), 'puncte'), where('activ', '==', true));

    this.unsubscribe = onSnapshot(
      q,
      (snap) => {
        this.puncte.set(snap.docs.map((d) => mapeazaPunct(d.id, d.data())));
        this.seIncarca.set(false);
        this.eroare.set(null);
      },
      (err) => {
        this.seIncarca.set(false);
        this.eroare.set(err.message);
      },
    );
  }

  opresteAbonamentul(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  /** Punctele candidate pentru rutare: functionale si suficient de credibile (UC5). */
  candidatePentruRutare(scorMinim: number): Punct[] {
    return this.puncte().filter(
      (p) => p.stare === 'functional' && p.scor_incredere >= scorMinim,
    );
  }
}

/** Traduce documentul Firestore in modelul aplicatiei. */
export function mapeazaPunct(id: string, d: Record<string, any>): Punct {
  return {
    id,
    nume_locatie: d['nume_locatie'] ?? '',
    adresa: d['adresa'] ?? '',
    sector: d['sector'] ?? 0,
    lat: d['geo']?.latitude ?? d['lat'] ?? 0,
    lon: d['geo']?.longitude ?? d['lon'] ?? 0,
    materiale: d['materiale'] ?? [],
    program: d['program'] ?? '',
    stare: (d['stare'] ?? 'necunoscut') as Stare,
    scor_incredere: d['scor_incredere'] ?? 0,
    actualizat_la: d['actualizat_la']?.toDate?.() ?? null,
    activ: d['activ'] ?? true,
  };
}
