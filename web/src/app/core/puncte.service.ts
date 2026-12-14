/**
 * Accesul la colectiile `puncte` si `rapoarte` din Firestore, cu abonamente realtime.
 *
 * Acesta este mecanismul prin care starea de pe harta se schimba fara refresh (F12):
 * `onSnapshot` face push de la server catre client, nu facem polling.
 *
 * Starea afisata se DERIVA in browser din rapoartele valabile (ultimele 6 ore), cu acelasi
 * algoritm ca Cloud Function-ul `laRaportNou` (vezi `scor.ts`). Asa harta se actualizeaza
 * si cand functiile nu sunt publicate (planul Spark): un punct isi schimba culoarea si forma
 * dupa ce scorul de incredere atinge `scorMinimAfisare`; raportul unui administrator are
 * scor 1, deci trece imediat.
 */
import { Injectable, signal, computed, inject, DestroyRef } from '@angular/core';
import {
  collection,
  onSnapshot,
  query,
  where,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, firebaseConfigurat } from './firebase';
import { PARAMETRI_IMPLICITI, stareAfisata, type RaportPentruScor, type StareAfisata } from './scor';
import { environment } from '../../environments/environment';
import type { Punct, Stare, StareRaportata } from './models';

/** Cat de des se recalculeaza starea pentru a lasa rapoartele sa expire (ms). */
const INTERVAL_REEVALUARE_MS = 30_000;

@Injectable({ providedIn: 'root' })
export class PuncteService {
  private readonly destroyRef = inject(DestroyRef);

  /** Punctele asa cum sunt in Firestore (campul `stare` de acolo nu se foloseste la afisare). */
  private readonly puncteBrute = signal<Punct[]>([]);
  /** Rapoartele valabile, grupate pe punct. */
  private readonly rapoartePePunct = signal<Map<string, RaportPentruScor[]>>(new Map());
  private readonly acum = signal(Date.now());

  /** Starea afisata pentru fiecare punct (derivata din rapoarte). */
  readonly stariDerivate = computed(() => {
    const acum = this.acum();
    const prag = environment.reguli.scorMinimAfisare;
    const rapoarte = this.rapoartePePunct();
    const rezultat = new Map<string, StareAfisata>();
    for (const p of this.puncteBrute()) {
      rezultat.set(p.id, stareAfisata(rapoarte.get(p.id) ?? [], acum, prag));
    }
    return rezultat;
  });

  /** Toate punctele active, cu starea derivata din rapoarte, actualizate in timp real. */
  readonly puncte = computed<Punct[]>(() => {
    const stari = this.stariDerivate();
    return this.puncteBrute().map((p) => {
      const s = stari.get(p.id);
      return s ? { ...p, stare: s.stare, scor_incredere: s.scor } : p;
    });
  });

  readonly seIncarca = signal(false);
  readonly eroare = signal<string | null>(null);

  readonly numarPuncte = computed(() => this.puncte().length);
  readonly numarFunctionale = computed(
    () => this.puncte().filter((p) => p.stare === 'functional').length,
  );

  private unsubscribePuncte: Unsubscribe | null = null;
  private unsubscribeRapoarte: Unsubscribe | null = null;
  private cronometru: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.opresteAbonamentul());
  }

  /**
   * Porneste abonamentele realtime. Idempotent - al doilea apel nu creeaza
   * al doilea listener.
   */
  porneste(): void {
    if (this.unsubscribePuncte) return;

    if (!firebaseConfigurat()) {
      this.eroare.set(
        'Firebase nu este configurat. Copiati environment.example.ts in environment.ts si completati datele proiectului.',
      );
      return;
    }

    this.seIncarca.set(true);
    this.unsubscribePuncte = onSnapshot(
      query(collection(db(), 'puncte'), where('activ', '==', true)),
      (snap) => {
        this.puncteBrute.set(snap.docs.map((d) => mapeazaPunct(d.id, d.data())));
        this.seIncarca.set(false);
        this.eroare.set(null);
      },
      (err) => {
        this.seIncarca.set(false);
        this.eroare.set(err.message);
      },
    );

    // Doar rapoartele din fereastra de valabilitate. Un raport nou apare imediat, inclusiv cel
    // scris local (cu marca de timp estimata), inainte sa fie confirmat de server.
    const limita = Timestamp.fromMillis(Date.now() - PARAMETRI_IMPLICITI.valabilitateOre * 3_600_000);
    this.unsubscribeRapoarte = onSnapshot(
      query(collection(db(), 'rapoarte'), where('creat_la', '>=', limita)),
      (snap) => {
        const grupate = new Map<string, RaportPentruScor[]>();
        for (const d of snap.docs) {
          const r = d.data({ serverTimestamps: 'estimate' });
          const creatLa = (r['creat_la'] as Timestamp | undefined)?.toMillis();
          if (!r['punct_id'] || creatLa === undefined) continue;
          const lista = grupate.get(r['punct_id']) ?? [];
          lista.push({
            stare: r['stare'] as StareRaportata,
            creatLaMs: creatLa,
            laFataLocului: r['la_fata_locului'] === true,
            deLaAdmin: r['de_la_admin'] === true,
          });
          grupate.set(r['punct_id'], lista);
        }
        this.rapoartePePunct.set(grupate);
        this.acum.set(Date.now());
      },
      // Fara rapoarte (ex. regulile le refuza) punctele raman cu starea "necunoscut".
      () => this.rapoartePePunct.set(new Map()),
    );

    this.cronometru = setInterval(() => this.acum.set(Date.now()), INTERVAL_REEVALUARE_MS);
  }

  opresteAbonamentul(): void {
    this.unsubscribePuncte?.();
    this.unsubscribeRapoarte?.();
    this.unsubscribePuncte = null;
    this.unsubscribeRapoarte = null;
    if (this.cronometru) clearInterval(this.cronometru);
    this.cronometru = null;
  }

  /** Detalii despre cum s-a ajuns la starea afisata a unui punct. */
  detalii(punctId: string): StareAfisata | null {
    return this.stariDerivate().get(punctId) ?? null;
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
